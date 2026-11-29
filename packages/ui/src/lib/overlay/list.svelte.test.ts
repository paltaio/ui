import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ComboboxHarness from '../components/combobox/ComboboxHarness.test.svelte';
import PopoverHarness from '../components/popover/PopoverHarness.test.svelte';
import SelectHarness from '../components/select/SelectHarness.test.svelte';
import { forcedColors, line, outline } from '../components/style.test.utils.js';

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
