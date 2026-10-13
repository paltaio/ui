import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DialogHarness from './DialogHarness.test.svelte';

const trigger = () => page.getByRole('button', { name: 'Rename' });
const content = () => page.getByTestId('content');
const dialog = () => content().element() as HTMLDialogElement;
const state = () => page.getByTestId('state');

// Browsers count the Escapes a page prevents across the whole document, so this test has a
// document of its own.
test('with escapeKeydownBehavior="ignore" Escape keeps the dialog open until the browser closes it', async () => {
	const onOpenChange = vi.fn();
	await render(DialogHarness, { escapeKeydownBehavior: 'ignore', onOpenChange });
	await trigger().click();
	await expect.element(content()).toBeVisible();
	const node = dialog();

	await userEvent.keyboard('{Escape}');
	expect(node.open).toBe(true);
	await expect.element(state()).toHaveTextContent('Open');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);

	// Without a click or a key other than Escape in between, browsers let a page keep a dialog
	// open on Escape only so many times, then close it anyway.
	for (let presses = 0; node.open && presses < 5; presses++) {
		await userEvent.keyboard('{Escape}');
		if (node.open) await expect.element(state()).toHaveTextContent('Open');
	}
	expect(node.open).toBe(false);
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange).toHaveBeenLastCalledWith(false);
	await expect.element(trigger()).toHaveFocus();
});
