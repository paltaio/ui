import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import FieldHarness from './FieldHarness.test.svelte';

const control = () => page.getByTestId('control');
const label = () => page.getByTestId('field').element().querySelector('label')!;
const error = () =>
	page.getByTestId('field').element().querySelector<HTMLElement>('[data-slot="field-error"]')!;
const rect = (element: Element) => element.getBoundingClientRect();

test('the label points at the control, which takes the id', async () => {
	await render(FieldHarness);
	const node = control().element();

	expect(node.id).not.toBe('');
	await expect.element(label()).toHaveAttribute('for', node.id);
	await expect.element(control()).toHaveAccessibleName('Window');
	await userEvent.click(label());
	await expect.element(control()).toHaveFocus();
});

test('aria-describedby lists the description, and the error while there is one', async () => {
	const { rerender } = await render(FieldHarness, { description: 'Hosts restart once.' });

	await expect.element(control()).toHaveAccessibleDescription('Hosts restart once.');
	await rerender({ error: 'Pick a window.' });
	await expect.element(control()).toHaveAccessibleDescription('Hosts restart once. Pick a window.');
	await rerender({ description: undefined });
	await expect.element(control()).toHaveAccessibleDescription('Pick a window.');
	await rerender({ error: undefined });
	await expect.element(control()).not.toHaveAttribute('aria-describedby');
});

test('aria-invalid follows the error', async () => {
	const { rerender } = await render(FieldHarness);

	await expect.element(control()).not.toHaveAttribute('aria-invalid');
	await expect.element(page.getByTestId('field')).not.toHaveAttribute('data-invalid');
	await rerender({ error: 'Pick a window.' });
	await expect.element(control()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(page.getByTestId('field')).toHaveAttribute('data-invalid');
	await rerender({ error: '' });
	await expect.element(control()).not.toHaveAttribute('aria-invalid');
});

test('required marks the label, outside the accessible name, and sets required on the control', async () => {
	const { rerender } = await render(FieldHarness, { required: true });
	const marker = page.getByTestId('field').element().querySelector('label > [aria-hidden="true"]');

	expect(marker?.textContent).toBe('*');
	await expect.element(control()).toBeRequired();
	await expect.element(control()).toHaveAccessibleName('Window');
	await rerender({ required: false });
	await expect.element(control()).not.toBeRequired();
	expect(page.getByTestId('field').element().querySelector('label > [aria-hidden]')).toBeNull();
});

test('a textarea, a select and a checkbox take the same wiring', async () => {
	for (const kind of ['textarea', 'select', 'checkbox'] as const) {
		const { unmount } = await render(FieldHarness, {
			control: kind,
			description: 'Hosts restart once.',
			error: 'Pick a window.',
			required: true
		});
		const node = control().element();

		expect(node.localName).toBe(kind === 'checkbox' ? 'input' : kind);
		await expect.element(control()).toHaveAccessibleName('Window');
		await expect
			.element(control())
			.toHaveAccessibleDescription('Hosts restart once. Pick a window.');
		await expect.element(control()).toHaveAttribute('aria-invalid', 'true');
		await expect.element(control()).toBeRequired();
		await unmount();
	}
});

/** The box of the first line of text in an element. */
function firstLine(element: Element) {
	const range = document.createRange();
	range.selectNodeContents(element);
	return range.getClientRects()[0];
}

test('a checkbox sits before its label, lined up with its first line, and a click on the label toggles it', async () => {
	onTestFinished(() => document.documentElement.removeAttribute('dir'));
	for (const dir of ['ltr', 'rtl']) {
		for (const text of [
			'Window',
			'Roll back a host that fails its health checks to the snapshot taken before the update'
		]) {
			document.documentElement.dir = dir;
			const { unmount } = await render(FieldHarness, {
				control: 'checkbox',
				label: text,
				description: 'Hosts restart once.'
			});
			const box = rect(control().element());
			const name = rect(label());
			const line = firstLine(label());
			const description = rect(page.getByText('Hosts restart once.').element());

			if (text !== 'Window') expect(name.height).toBeGreaterThan(line.height * 1.5);
			if (dir === 'ltr') expect(box.right).toBeLessThanOrEqual(name.left);
			else expect(box.left).toBeGreaterThanOrEqual(name.right);
			expect(Math.abs(box.top + box.height / 2 - (line.top + line.height / 2))).toBeLessThan(1);
			expect(description.top).toBeGreaterThanOrEqual(name.bottom);
			if (dir === 'ltr') expect(description.left).toBe(name.left);
			else expect(description.right).toBe(name.right);

			await userEvent.click(label());
			await expect.element(control()).toBeChecked();
			await unmount();
		}
	}
});

test('the error is announced from a live region already in the page, and focus stays put', async () => {
	const { rerender } = await render(FieldHarness);
	const region = error();

	expect(region.getAttribute('aria-live')).toBe('polite');
	expect(region.textContent?.trim()).toBe('');
	expect(region.getAttribute('role')).toBeNull();

	await control().click();
	await userEvent.tab();
	const next = page.getByRole('textbox', { name: 'Next' });
	await expect.element(next).toHaveFocus();
	await rerender({ error: 'Pick a window.' });

	expect(error()).toBe(region);
	await expect.element(region).toHaveTextContent('Pick a window.');
	expect(region.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	await expect.element(next).toHaveFocus();
});

test('a missing description or error leaves no space under the control', async () => {
	const { rerender } = await render(FieldHarness);
	const field = page.getByTestId('field').element();
	const bottom = () => rect(field).bottom;
	const input = control().element().closest('[data-slot="input"]')!;

	expect(bottom()).toBe(rect(input).bottom);
	await rerender({ error: 'Pick a window.' });
	await expect.poll(bottom).toBeGreaterThan(rect(input).bottom);
	await rerender({ error: undefined });
	await expect.poll(bottom).toBe(rect(input).bottom);
});

test('a palta-select is as tall as a medium Input, and its text is 16px on a coarse pointer', async (context) => {
	await render(FieldHarness, { control: 'select' });
	const select = control().element().parentElement!;
	const input = page
		.getByRole('textbox', { name: 'Next' })
		.element()
		.closest('[data-slot="input"]')!;

	expect(rect(select).height).toBe(rect(input).height);
	expect(getComputedStyle(select).fontSize).toBe(getComputedStyle(input).fontSize);

	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(getComputedStyle(select).fontSize).toBe('16px');
	expect(rect(select).height).toBe(rect(input).height);
});

test('a palta-checkbox has the fill and raised edge of an Input, and the action color for both when checked', async () => {
	await render(FieldHarness, { control: 'checkbox' });
	const node = control().element() as HTMLInputElement;
	const settle = () => Promise.all(node.getAnimations().map((animation) => animation.finished));
	const computed = (property: 'backgroundColor' | 'boxShadow', value: string) => {
		const probe = document.createElement('span');
		probe.style[property] = value;
		node.after(probe);
		const result = getComputedStyle(probe)[property];
		probe.remove();
		return result;
	};

	await userEvent.unhover(node);
	await settle();
	expect(getComputedStyle(node).backgroundColor).toBe(
		computed('backgroundColor', 'var(--palta-color-control-fill)')
	);
	expect(getComputedStyle(node).boxShadow).toBe(
		computed('boxShadow', '0 0 0 1px transparent, var(--palta-shadow-raised)')
	);

	await userEvent.click(node);
	expect(node.checked).toBe(true);
	await settle();
	expect(getComputedStyle(node).backgroundColor).toBe(
		computed('backgroundColor', 'var(--palta-color-action)')
	);
	expect(getComputedStyle(node).boxShadow).toBe(
		computed('boxShadow', '0 0 0 1px var(--palta-color-action), var(--palta-shadow-raised)')
	);
});

test('every kind of control in a Field has no axe violations in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const kind of ['input', 'textarea', 'select', 'checkbox'] as const) {
			const { container, unmount } = await render(FieldHarness, {
				control: kind,
				theme,
				description: 'Hosts restart once.',
				error: 'Pick a window.',
				required: true
			});
			expect((await axe.run(container)).violations).toEqual([]);
			await unmount();
		}
	}
});
