import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { transitions } from '../style.test.utils.js';
import PopoverHarness from './PopoverHarness.test.svelte';
import { content, open } from './popover.test.utils.js';

test('the content stays in the DOM until its exit animation ends, and takes no presses meanwhile', async () => {
	await render(PopoverHarness, { duration: 5000 });
	await open();
	const node = content().element() as HTMLElement;
	await expect.poll(() => transitions(node).length).toBe(2);
	for (const transition of transitions(node)) transition.finish();
	await expect.poll(() => transitions(node)).toEqual([]);

	await userEvent.keyboard('{Escape}');
	await expect.element(content()).toHaveAttribute('data-state', 'closed');
	await expect.poll(() => transitions(node).length).toBe(2);
	const closing = transitions(node);
	for (const transition of closing) {
		expect(transition.effect?.getComputedTiming().duration).toBe(5000);
	}
	expect(node.inert).toBe(true);
	expect(getComputedStyle(node).pointerEvents).toBe('none');
	expect(content().element()).toBe(node);

	for (const transition of closing) transition.finish();
	await expect.element(content()).not.toBeInTheDocument();
});
