import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SelectHarness from './SelectHarness.test.svelte';
import {
	content,
	highlighted,
	listbox,
	tab,
	transitions,
	trigger,
	value
} from './select.test.utils.js';

test('typing in the open list highlights the next option that starts with the letters typed', async () => {
	await render(SelectHarness);
	await tab();
	await userEvent.keyboard('{Enter}');

	await userEvent.keyboard('f');
	await highlighted('Frankfurt');
	await userEvent.keyboard('f');
	await highlighted('Falkenstein');
	await new Promise((resolve) => setTimeout(resolve, 600));
	await userEvent.keyboard('ne');
	await highlighted('New York');
	await new Promise((resolve) => setTimeout(resolve, 600));
	// Dublin is disabled: typeahead skips it.
	await userEvent.keyboard('d');
	await highlighted('New York');
});

test('typing on the closed trigger opens the list at the match, and a space continues the search', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { value: 'ams', onValueChange });
	await tab();

	await userEvent.keyboard('m');
	await expect.element(listbox()).toBeVisible();
	await highlighted('Montreal');
	expect(onValueChange).not.toHaveBeenCalled();
	await userEvent.keyboard('{Escape}');
	await new Promise((resolve) => setTimeout(resolve, 600));

	await userEvent.keyboard('sao p');
	await highlighted('São Paulo');
	await expect.element(listbox()).toBeVisible();
	await new Promise((resolve) => setTimeout(resolve, 600));
	await userEvent.keyboard('{Enter}');
	await expect.element(value()).toHaveTextContent('gru');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('gru');
});

test('a closing list stays in the DOM until its exit animation ends, and takes no presses', async () => {
	await render(SelectHarness, { duration: 10000 });
	await tab();
	await userEvent.keyboard('{Enter}');
	const node = content().element();
	await expect.poll(() => transitions(node).length).toBe(2);
	for (const transition of transitions(node)) transition.finish();

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await expect.poll(() => transitions(node).length).toBe(2);
	expect(node.isConnected).toBe(true);
	expect((node as HTMLElement).inert).toBe(true);
	await expect.element(trigger()).not.toHaveAttribute('aria-activedescendant');

	for (const transition of transitions(node)) transition.finish();
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('none');
});
