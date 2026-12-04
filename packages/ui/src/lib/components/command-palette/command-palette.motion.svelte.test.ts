import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { own } from '../dialog/dialog.test.utils.js';
import { focus, parkMouse, press, start } from '../shared.test.utils.js';
import { finish } from '../style.test.utils.js';
import CommandPaletteHarness from './CommandPaletteHarness.test.svelte';
import { content, field, highlighted, modK, wide } from './command-palette.test.utils.js';

afterEach(parkMouse);

/** A duration long enough that every reopen in these tests lands inside the exit. */
const duration = 10000;

const dialog = () => content().element() as HTMLDialogElement;

/** Waits until the dialog closes, then ends its exit at once. */
async function endExit(node: HTMLDialogElement) {
	await expect.poll(() => node.getAttribute('data-state')).toBe('closed');
	await expect
		.poll(() => {
			finish(own(node));
			return node.isConnected;
		})
		.toBe(false);
}

/** Opens the palette with Mod+K from the first field, and returns its dialog. */
async function openFromStart() {
	focus(start());
	await modK();
	await expect.element(field()).toHaveFocus();
	return dialog();
}

test('a reopen during the exit of a run drops the run: a dismiss then gives focus back to the opener and keeps the query', async () => {
	await wide();
	const { rerender } = await render(CommandPaletteHarness, { duration });
	const node = await openFromStart();

	await userEvent.keyboard('edit');
	await highlighted('Edit notes');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => node.getAttribute('data-state')).toBe('closed');
	await rerender({ open: true });
	await expect.poll(() => node.getAttribute('data-state')).toBe('open');

	await press(content(), 0.5, -0.2);
	await endExit(node);
	await expect.element(start()).toHaveFocus();
	await modK();
	await expect.element(field()).toHaveValue('edit');
});

test('a reopen during the exit of a dismiss selects the kept query, so typing replaces it', async () => {
	const { rerender } = await render(CommandPaletteHarness, { duration });
	const node = await openFromStart();

	await userEvent.keyboard('abc');
	await modK();
	await expect.poll(() => node.getAttribute('data-state')).toBe('closed');
	await rerender({ open: true });
	await expect.poll(() => node.getAttribute('data-state')).toBe('open');
	await expect.element(field()).toHaveFocus();

	await userEvent.keyboard('x');
	await expect.element(field()).toHaveValue('x');
});
