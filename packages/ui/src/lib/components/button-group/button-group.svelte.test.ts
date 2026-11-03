import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { parkMouse, tab } from '../shared.test.utils.js';
import { resolve, settle, shownColors } from '../style.test.utils.js';
import ButtonGroupHarness from './ButtonGroupHarness.test.svelte';

test('renders a labelled group around its buttons', async () => {
	await render(ButtonGroupHarness);
	const group = page.getByRole('group', { name: 'History', exact: true });

	await expect.element(group).toHaveAttribute('data-slot', 'button-group');
	expect(group.element().querySelectorAll('[data-slot="button"]')).toHaveLength(3);
});

test('buttons take the variant and size of the group over their own', async () => {
	await render(ButtonGroupHarness);
	const button = (name: string) => page.getByRole('button', { name, exact: true });

	await expect
		.element(page.getByRole('group', { name: 'History' }))
		.toHaveAttribute('data-variant', 'soft');
	await expect.element(button('Today')).toHaveAttribute('data-variant', 'soft');
	await expect.element(button('Today')).toHaveAttribute('data-size', 'md');
	await expect.element(button('Week')).toHaveAttribute('data-variant', 'ghost');
	await expect.element(button('Week')).toHaveAttribute('data-size', 'sm');
	expect(getComputedStyle(button('Week').element()).color).toBe(
		getComputedStyle(button('Day').element()).color
	);
});

test('the group draws the surface and its buttons draw none', async () => {
	await render(ButtonGroupHarness);
	const group = getComputedStyle(page.getByRole('group', { name: 'History' }).element());
	const today = getComputedStyle(
		page.getByRole('button', { name: 'Today', exact: true }).element()
	);

	expect(group.boxShadow).not.toBe('none');
	expect(today.boxShadow).toBe('none');
	expect(today.backgroundColor).toBe('rgba(0, 0, 0, 0)');
});

test('a focused button has its text color as the ring in a primary or danger group, and the focus color in a soft one', async () => {
	const { rerender } = await render(ButtonGroupHarness);
	const back = page.getByRole('button', { name: 'Back', exact: true });
	const ring = () => getComputedStyle(back.element()).outlineColor;

	for (const variant of ['primary', 'danger'] as const) {
		await rerender({ variant });
		await tab(back);
		expect(ring(), variant).toBe(getComputedStyle(back.element()).color);
	}
	await rerender({ variant: 'soft' });
	await tab(back);
	expect(ring()).toBe(resolve('var(--palta-color-focus)', back.element()));
});

test('in paper a danger group is the danger fill, flat, with no sheen or shadow', async () => {
	const html = document.documentElement;
	html.dataset.theme = 'paper';
	onTestFinished(() => html.removeAttribute('data-theme'));
	await render(ButtonGroupHarness, { variant: 'danger' });
	const group = page.getByRole('group', { name: 'History' }).element();
	await parkMouse();
	await settle(group);
	const style = getComputedStyle(group);

	expect(style.backgroundColor).toBe(resolve('var(--palta-color-danger-fill)', group));
	expect(shownColors(style.backgroundImage, style.boxShadow)).toEqual([]);
});

test('has no axe violations', async () => {
	const { container } = await render(ButtonGroupHarness);
	const results = await axe.run(container);

	expect(results.violations).toEqual([]);
});
