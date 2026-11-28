import axe from 'axe-core';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { hitsAround, tab } from '../shared.test.utils.js';
import { forcedColors, line, lines, outline, resolve } from '../style.test.utils.js';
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

test('with the 44px hit area of a coarse pointer a grouped button takes the pointer 44px tall over its own width', async () => {
	await render(ButtonGroupHarness);
	const group = page.getByRole('group', { name: 'History' }).element() as HTMLElement;
	group.style.marginBlock = '16px';
	for (const button of group.querySelectorAll<HTMLElement>('[data-slot="button"]')) {
		button.style.setProperty('--palta-button-hit', '44px');
	}
	const today = page.getByRole('button', { name: 'Today', exact: true }).element();
	const forward = page.getByRole('button', { name: 'Forward', exact: true }).element();
	const box = today.getBoundingClientRect();

	expect(forward.getBoundingClientRect().height).toBe(32);
	expect(
		today.contains(document.elementFromPoint(box.right - 1, box.top + box.height / 2)),
		'1px inside the end of Today, before the icon-only Forward'
	).toBe(true);
	expect(hitsAround(forward, 5.5)).toMatchObject({ top: true, bottom: true });
});

test('has no axe violations', async () => {
	const { container } = await render(ButtonGroupHarness);
	const results = await axe.run(container);

	expect(results.violations).toEqual([]);
});

test('in forced colors a group has a 1px CanvasText edge inside its box, and the dividers between its buttons are CanvasText', async (context) => {
	const system = await forcedColors(context);
	await render(ButtonGroupHarness);
	const group = page.getByRole('group', { name: 'History' }).element();
	const today = page.getByRole('button', { name: 'Today', exact: true }).element();

	expect(outline(group)).toEqual(line(system('CanvasText')));
	expect(getComputedStyle(today, '::before').backgroundColor).toBe(system('CanvasText'));
});

test('in forced colors a hovered button in a group has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(ButtonGroupHarness);
	const today = page.getByRole('button', { name: 'Today', exact: true });

	await userEvent.hover(today);
	expect(today.element().matches(':hover')).toBe(true);
	expect(lines(today.element())).toContainEqual(line(system('Highlight')));
});
