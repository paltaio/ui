import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ComboboxHarness from '../components/combobox/ComboboxHarness.test.svelte';
import CommandPaletteHarness from '../components/command-palette/CommandPaletteHarness.test.svelte';
import {
	cmd,
	group,
	row,
	rootPage
} from '../components/command-palette/command-palette.test.utils.js';
import PopoverHarness from '../components/popover/PopoverHarness.test.svelte';
import SelectHarness from '../components/select/SelectHarness.test.svelte';
import { forcedColors, line, near, outline, px, rect } from '../components/style.test.utils.js';
import { iconServer } from '../icons/index.js';

test('in forced colors an open Popover, Select list and Combobox list each have a 1px CanvasText outline inside their box', async (context) => {
	const system = await forcedColors(context);
	for (const [name, open] of [
		['popover', () => render(PopoverHarness, { open: true })],
		['select', () => render(SelectHarness, { open: true })],
		['combobox', () => render(ComboboxHarness, { open: true })]
	] as const) {
		const { unmount } = await open();
		const panel = page.getByTestId('content');
		await expect.element(panel).toBeVisible();

		expect.soft(outline(panel.element()), name).toEqual(line(system('CanvasText')));
		await unmount();
	}
});

test('in a small and a medium list every option keeps its check as far from its end as its label starts from its start', async () => {
	const sizes = [
		['sm', '--palta-space-2'],
		['md', '--palta-space-3']
	] as const;
	for (const [size, token] of sizes) {
		const { unmount } = await render(SelectHarness, { size, open: true });
		const panel = page.getByTestId('content');
		await expect.element(panel).toBeVisible();
		const inset = px(token);
		const options = [...panel.element().querySelectorAll('[data-slot="select-item"]')];
		expect(options.length, size).toBeGreaterThan(1);
		for (const option of options) {
			const part = (slot: string) => {
				const node = option.querySelector(`[data-slot="select-item-${slot}"]`);
				if (!node) throw new Error(`${option.textContent}: no ${slot}`);
				return rect(node);
			};
			const where = `${size}, ${option.textContent?.trim()}`;
			near(part('text').left - rect(option).left, inset, `${where}: label from the start`, 0.5);
			near(rect(option).right - part('indicator').right, inset, `${where}: check to the end`, 0.5);
		}
		await unmount();
	}
});

test('in forced colors a disabled option, its icon, its detail and its Kbd caps are GrayText', async (context) => {
	const system = await forcedColors(context);
	await render(CommandPaletteHarness, {
		open: true,
		root: rootPage([
			group('Commands', [
				cmd('Open settings'),
				cmd('Restart worker', {
					disabled: true,
					icon: iconServer,
					detail: 'staging',
					shortcut: { id: 'restart-worker', keys: 'mod+shift+y' }
				})
			])
		])
	});
	await expect.element(page.getByRole('combobox')).toHaveFocus();
	const option = row('Restart worker');
	const part = (selector: string) => {
		const node = option.querySelector(selector);
		if (!node) throw new Error(`the disabled option has no ${selector}`);
		return node;
	};
	const gray = system('GrayText');
	expect(gray).not.toBe(system('CanvasText'));

	for (const [name, node] of [
		['option', option],
		['label', part('.palta-list-option-text')],
		['icon', part('.palta-icon')],
		['detail', part('.palta-list-option-detail')],
		['cap', part('.palta-kbd')]
	] as const) {
		expect.soft(getComputedStyle(node).color, name).toBe(gray);
	}
});
