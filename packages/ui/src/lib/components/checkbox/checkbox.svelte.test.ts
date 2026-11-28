import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { allSides, hitsAround } from '../shared.test.utils.js';
import { forcedColors, resolve, settle, unregister } from '../style.test.utils.js';
import CheckboxHarness from './CheckboxHarness.test.svelte';
import { drawn, marks, node, rollback } from './checkbox.test.utils.js';

const notify = () => page.getByRole('checkbox', { name: 'Notify the owner' });
const state = () => page.getByTestId('state');
const submitted = () => page.getByTestId('submitted');
const form = () => page.getByTestId('form').element() as HTMLFormElement;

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
	expect(getComputedStyle(node()).borderTopColor).toBe(
		resolve('var(--palta-color-status-danger)', node())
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

test('reduced motion draws the marks at once', async () => {
	await render(CheckboxHarness, { reducedMotion: true });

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

test('a box inside a label takes the pointer 24px each way around its middle', async () => {
	await render(CheckboxHarness);
	const small = notify().element();

	expect(hitsAround(small, 4.5), 'sm, 4.5px out').toEqual(allSides(true));
	expect(hitsAround(small, 6), 'sm, 6px out').toEqual(allSides(false));
});

test('in a Field, a box takes the pointer 24px tall from the start of the field to its label, and 24px wide where the label is closer', async () => {
	const { rerender } = await render(CheckboxHarness);
	/** The field's start edge and its label's start edge, in pixels from the box's start edge. */
	const edges = () => {
		const field = node().closest('[data-slot="field"]')!;
		const label = field.querySelector('[data-slot="field-label"]')!;
		const box = node().getBoundingClientRect().left;
		return [field.getBoundingClientRect().left - box, label.getBoundingClientRect().left - box];
	};
	/** Whether the point `x` pixels from the box's start edge, at its middle, is the box. */
	const hits = (x: number) => {
		const box = node().getBoundingClientRect();
		return document.elementFromPoint(box.left + x, box.top + box.height / 2) === node();
	};
	const blockSides = (distance: number) => {
		const { top, bottom } = hitsAround(node(), distance);
		return [top, bottom];
	};

	expect(edges(), 'md').toEqual([0, 24]);
	expect(blockSides(3.5), 'md, 3.5px above and below').toEqual([true, true]);
	expect(blockSides(5), 'md, 5px above and below').toEqual([false, false]);
	expect(hits(-1), 'md, 1px before the box').toBe(false);
	expect(hits(23), 'md, 1px before the label').toBe(true);

	await rerender({ size: 'sm' });
	expect(edges(), 'sm').toEqual([0, 22]);
	expect(hits(-1), 'sm, 1px before the box').toBe(false);
	expect(hits(23), 'sm, 1px into the label').toBe(true);
});

test('without registered properties an unchecked box draws no mark, and each state draws only its own', async () => {
	unregister('--palta-checkbox-');
	const { rerender } = await render(CheckboxHarness);
	// The widths of the tick, stem, dash and corner layers.
	const widths = () =>
		getComputedStyle(node())
			.backgroundSize.split(/,\s*/)
			.map((layer) => parseFloat(layer));

	expect(widths()).toEqual([0, 0, 0, 0]);
	await rollback().click();
	await expect.element(rollback()).toBeChecked();
	expect(widths().slice(0, 3)).toEqual([4, 6, 0]);
	expect(widths()[3]).toBeGreaterThan(0);
	await rerender({ indeterminate: true });
	await expect.element(rollback()).toBePartiallyChecked();
	expect(widths()).toEqual([0, 0, 8, 0]);
});

test('every state has no axe violations in every theme', async () => {
	await expectNoAxe(CheckboxHarness, [
		{ checked: true },
		{ indeterminate: true },
		{ error: 'Required for production hosts.', required: true },
		{ disabled: true, checked: true }
	]);
});

test('in forced colors a checked or indeterminate box is Highlight with HighlightText marks, and a disabled checked one GrayText with Canvas marks', async (context) => {
	const system = await forcedColors(context);
	const { rerender } = await render(CheckboxHarness, { checked: true, reducedMotion: true });
	const look = async () => {
		await settle(node());
		const style = getComputedStyle(node());
		return [style.backgroundColor, style.borderTopColor, style.color];
	};

	expect(await look(), 'checked').toEqual([
		system('Highlight'),
		system('Highlight'),
		system('HighlightText')
	]);

	await rerender({ checked: false, indeterminate: true });
	expect(await look(), 'indeterminate').toEqual([
		system('Highlight'),
		system('Highlight'),
		system('HighlightText')
	]);

	await rerender({ checked: true, indeterminate: false, disabled: true });
	expect(await look(), 'disabled').toEqual([
		system('GrayText'),
		system('GrayText'),
		system('Canvas')
	]);
});

test('in forced colors a checkbox that is checked shows its Highlight fill at once', async (context) => {
	const system = await forcedColors(context);
	await render(CheckboxHarness);

	node().click();
	expect(node().checked).toBe(true);
	expect(getComputedStyle(node()).backgroundColor).toBe(system('Highlight'));
});
