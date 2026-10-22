import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { tab, wait } from '../shared.test.utils.js';
import { finish, transitions } from '../style.test.utils.js';
import SelectHarness from './SelectHarness.test.svelte';
import { content, highlighted, listbox, option, trigger, value } from './select.test.utils.js';

test('typing in the open list highlights the next option that starts with the letters typed', async () => {
	await render(SelectHarness);
	await tab(trigger());
	await userEvent.keyboard('{Enter}');

	await userEvent.keyboard('f');
	await highlighted('Frankfurt');
	await userEvent.keyboard('f');
	await highlighted('Falkenstein');
	await wait(600);
	await userEvent.keyboard('ne');
	await highlighted('New York');
	await wait(600);
	// Dublin is disabled: typeahead skips it.
	await userEvent.keyboard('d');
	await highlighted('New York');
});

test('typing on the closed trigger opens the list at the match, and a space continues the search', async () => {
	const onValueChange = vi.fn();
	await render(SelectHarness, { value: 'ams', onValueChange });
	await tab(trigger());

	await userEvent.keyboard('m');
	await expect.element(listbox()).toBeVisible();
	await highlighted('Montreal');
	expect(onValueChange).not.toHaveBeenCalled();
	await userEvent.keyboard('{Escape}');
	await wait(600);

	await userEvent.keyboard('sao p');
	await highlighted('São Paulo');
	await expect.element(listbox()).toBeVisible();
	await wait(600);
	await userEvent.keyboard('{Enter}');
	await expect.element(value()).toHaveTextContent('gru');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('gru');
});

test('a closing list stays in the DOM until its exit animation ends, and takes no presses', async () => {
	await render(SelectHarness, { duration: 10000 });
	await tab(trigger());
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

	finish(node.getAnimations());
	await expect.element(content()).not.toBeInTheDocument();
	await expect.element(value()).toHaveTextContent('none');
});

test('a list reopened while it closes scrolls the selected option back into view', async () => {
	await render(SelectHarness, { scene: 'long', value: 'size-30', duration: 10000 });
	await tab(trigger());
	await userEvent.keyboard('{Enter}');
	await highlighted('Size 30');
	await userEvent.keyboard('{End}');
	await highlighted('Size 60');

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await userEvent.keyboard('{Enter}');
	await highlighted('Size 30');
	const list = content().element().getBoundingClientRect();
	const item = option('Size 30').element().getBoundingClientRect();
	expect(item.top).toBeGreaterThanOrEqual(list.top);
	expect(item.bottom).toBeLessThanOrEqual(list.bottom);
});
