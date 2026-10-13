import axe from 'axe-core';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { resolve } from '../components/style.test.utils.js';
import PlainButtonHarness from './PlainButtonHarness.test.svelte';

const slots = [
	'dialog-trigger',
	'dialog-close',
	'alert-dialog-trigger',
	'alert-dialog-cancel',
	'alert-dialog-action',
	'popover-trigger',
	'popover-close',
	'dropdown-menu-trigger',
	'tooltip-trigger',
	'collapsible-trigger',
	'file-trigger'
];

const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;

const button = (slot: string) =>
	document.querySelector<HTMLButtonElement>(`[data-slot="${slot}"]`)!;

test('each default button has no box and takes the font and color of its parent', async () => {
	await render(PlainButtonHarness, { theme: 'carbon' });
	const parent = page.getByTestId('parent').element();
	const color = getComputedStyle(parent).color;

	for (const slot of slots) {
		const style = getComputedStyle(button(slot));
		for (const side of sides) {
			expect.soft(style[`border${side}Width`], slot).toBe('0px');
			expect.soft(style[`padding${side}`], slot).toBe('0px');
			expect.soft(style[`margin${side}`], slot).toBe('0px');
		}
		expect.soft(style.backgroundColor, slot).toBe('rgba(0, 0, 0, 0)');
		expect.soft(style.color, slot).toBe(color);
		expect.soft(style.fontFamily, slot).toBe(getComputedStyle(parent).fontFamily);
	}
});

test('a disabled default button takes the disabled text color', async () => {
	await render(PlainButtonHarness, { theme: 'carbon', disabled: true });
	// The probe goes after a button, inside the themed parent.
	const disabled = resolve('var(--palta-color-content-disabled)', button(slots[0]));

	for (const slot of slots) {
		expect.soft(button(slot).disabled, slot).toBe(true);
		expect.soft(getComputedStyle(button(slot)).color, slot).toBe(disabled);
	}
});

test('the default buttons have no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(PlainButtonHarness, { theme });
		const results = await axe.run(container);

		expect(results.violations).toEqual([]);
		expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
		await unmount();
	}
});
