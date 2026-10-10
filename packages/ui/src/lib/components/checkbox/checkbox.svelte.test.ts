import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { resolve, settle } from '../style.test.utils.js';
import CheckboxHarness from './CheckboxHarness.test.svelte';

const rollback = () => page.getByRole('checkbox', { name: 'Roll back' });
const notify = () => page.getByRole('checkbox', { name: 'Notify the owner' });
const node = () => rollback().element() as HTMLInputElement;
const state = () => page.getByTestId('state');
const submitted = () => page.getByTestId('submitted');
const form = () => page.getByTestId('form').element() as HTMLFormElement;

/** The check mark and dash transitions running on the box, by property, with their timing. */
const marks = (element: Element) =>
	Object.fromEntries(
		element
			.getAnimations()
			.filter(
				(animation): animation is CSSTransition =>
					animation instanceof CSSTransition &&
					animation.transitionProperty.startsWith('--palta-checkbox-')
			)
			.map((animation) => [animation.transitionProperty, animation.effect!.getTiming()])
	);

/** How much of each mark is drawn. */
const drawn = (element: Element) =>
	['tick', 'stem', 'dash'].map((mark) =>
		Number(getComputedStyle(element).getPropertyValue(`--palta-checkbox-${mark}`))
	);

test('a click, a click on its label, and Space toggle it, and checked binds both ways', async () => {
	const { rerender } = await render(CheckboxHarness);

	await rollback().click();
	await expect.element(rollback()).toBeChecked();
	await expect.element(state()).toHaveTextContent('true false');
	await page.getByText('Roll back', { exact: true }).click();
	await expect.element(rollback()).not.toBeChecked();
	node().focus();
	await userEvent.keyboard(' ');
	await expect.element(rollback()).toBeChecked();
	await page.getByText('Notify the owner').click();
	await expect.element(notify()).not.toBeChecked();

	await rerender({ checked: false });
	await expect.element(rollback()).not.toBeChecked();
	await expect.element(state()).toHaveTextContent('false false');
});

test('onCheckedChange reports only what the user does', async () => {
	const onCheckedChange = vi.fn();
	const { rerender } = await render(CheckboxHarness, { onCheckedChange });

	await rerender({ checked: true });
	await expect.element(rollback()).toBeChecked();
	expect(onCheckedChange).not.toHaveBeenCalled();
	await rollback().click();
	await rollback().click();
	expect(onCheckedChange.mock.calls).toEqual([[false], [true]]);
});

test('Field names and describes it, and marks it invalid and required', async () => {
	await render(CheckboxHarness, {
		description: 'Restores the snapshot taken before the update.',
		error: 'Required for production hosts.',
		required: true
	});

	await expect
		.element(rollback())
		.toHaveAccessibleDescription(
			'Restores the snapshot taken before the update. Required for production hosts.'
		);
	await expect.element(rollback()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(rollback()).toBeRequired();
	expect(getComputedStyle(node()).boxShadow).toContain(
		resolve('color-mix(in oklab, var(--palta-color-status-danger) 40%, transparent)', node())
	);
});

test('the form submits name and value while checked, and a reset puts back the first state', async () => {
	await render(CheckboxHarness, { checked: true });

	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('rollback=yes notify=on');
	await rollback().click();
	await notify().click();
	form().requestSubmit();
	await expect.poll(() => submitted().element().textContent).toBe('rollback=yes notify=on, ');

	form().reset();
	await expect.element(rollback()).toBeChecked();
	await expect.element(notify()).toBeChecked();
	await expect.element(state()).toHaveTextContent('true false');
	form().requestSubmit();
	await expect
		.poll(() => submitted().element().textContent)
		.toBe('rollback=yes notify=on, , rollback=yes notify=on');
});

test('required blocks the submit while unchecked, and the browser focuses it', async () => {
	await render(CheckboxHarness, { required: true });

	await page.getByRole('textbox', { name: 'Start' }).click();
	form().requestSubmit();
	await expect.element(rollback()).toHaveFocus();
	expect(form().checkValidity()).toBe(false);
	expect(submitted().element().textContent).toBe('');

	await userEvent.keyboard(' ');
	await expect.element(rollback()).toBeChecked();
	form().requestSubmit();
	await expect.element(submitted()).toHaveTextContent('rollback=yes notify=on');
});

test('a disabled checkbox takes no click or focus, and has the disabled look checked', async () => {
	await render(CheckboxHarness, { disabled: true, checked: true });

	await expect.element(rollback()).toBeDisabled();
	node().click();
	await expect.element(rollback()).toBeChecked();
	await page.getByRole('textbox', { name: 'Start' }).click();
	await userEvent.tab();
	await expect.element(notify()).toHaveFocus();
	const style = getComputedStyle(node());
	expect(style.backgroundColor).toBe(resolve('var(--palta-color-state-selected)', node()));
	expect(style.color).toBe(resolve('var(--palta-color-content-disabled)', node()));
	expect(style.cursor).toBe('not-allowed');
});

test('indeterminate draws a dash with the checked fill, and the next toggle clears it', async () => {
	const { rerender } = await render(CheckboxHarness);

	await rerender({ indeterminate: true });
	expect(node().indeterminate).toBe(true);
	expect(node().matches(':indeterminate')).toBe(true);
	await expect.element(rollback()).toBePartiallyChecked();
	await settle(node());
	expect(drawn(node())).toEqual([0, 0, 1]);
	expect(getComputedStyle(node()).backgroundColor).toBe(
		resolve('var(--palta-color-action)', node())
	);

	await rollback().click();
	expect(node().indeterminate).toBe(false);
	await expect.element(state()).toHaveTextContent('true false');
	await settle(node());
	expect(drawn(node())).toEqual([1, 1, 0]);
});

test('the check mark draws in, the tick then the stem, and out in reverse', async () => {
	await render(CheckboxHarness);

	node().click();
	const on = marks(node());
	expect(on['--palta-checkbox-tick'].delay).toBe(0);
	expect(on['--palta-checkbox-stem'].delay).toBeCloseTo(
		Number(on['--palta-checkbox-tick'].duration)
	);
	await settle(node());
	expect(drawn(node())).toEqual([1, 1, 0]);

	node().click();
	const off = marks(node());
	expect(off['--palta-checkbox-stem'].delay).toBe(0);
	expect(off['--palta-checkbox-tick'].delay).toBeCloseTo(
		Number(off['--palta-checkbox-stem'].duration)
	);
	await settle(node());
	expect(drawn(node())).toEqual([0, 0, 0]);
});

test('reduced motion draws the marks at once', async () => {
	await render(CheckboxHarness, { reducedMotion: true });

	node().click();
	expect(marks(node())).toEqual({});
	expect(drawn(node())).toEqual([1, 1, 0]);
});

test('prefers-reduced-motion draws the marks at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(CheckboxHarness);

	node().click();
	expect(marks(node())).toEqual({});
	expect(drawn(node())).toEqual([1, 1, 0]);
});

test('md is a 16px box and sm a 14px one, with a check mark to scale', async () => {
	await render(CheckboxHarness, { reducedMotion: true });
	node().click();

	for (const [checkbox, size, layers] of [
		[node(), 16, ['4px 4px', '6px 6px']],
		[notify().element(), 14, ['3px 3px', '5px 5px']]
	] as const) {
		const box = checkbox.getBoundingClientRect();
		expect([box.width, box.height]).toEqual([size, size]);
		expect(getComputedStyle(checkbox).backgroundSize.split(/,\s*/).slice(0, 2)).toEqual(layers);
	}
});

test('every state has no axe violations in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const props of [
			{ checked: true },
			{ indeterminate: true },
			{ error: 'Required for production hosts.', required: true },
			{ disabled: true, checked: true }
		]) {
			const { container, unmount } = await render(CheckboxHarness, { theme, ...props });
			expect((await axe.run(container)).violations).toEqual([]);
			await unmount();
		}
	}
});
