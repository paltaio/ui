import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ResizableHarness from './ResizableHarness.test.svelte';
import { handle, panel, width, focusHandle } from './resizable.test.utils.js';

test('keys pressed during the animation turn it, and it ends where the last key leaves it', async () => {
	await render(ResizableHarness, { collapsible: true, duration: 220 });
	const node = panel().element();
	focusHandle();
	await userEvent.keyboard('{Enter}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsing');
	await userEvent.keyboard('{Enter}');
	await expect.element(handle()).toHaveAttribute('aria-valuenow', '150');
	await userEvent.keyboard('{ArrowLeft}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(width(node)).toBe(166);
});
