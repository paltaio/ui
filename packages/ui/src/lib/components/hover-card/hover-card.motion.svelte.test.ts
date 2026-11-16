import { afterEach, expect, onTestFinished, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { parkMouse } from '../shared.test.utils.js';
import { finish } from '../style.test.utils.js';
import HoverCardHarness from './HoverCardHarness.test.svelte';
import { quota, quotaCard } from './hover-card.test.utils.js';

// Parks the mouse on the first field, so the next harness does not render under it.
afterEach(parkMouse);

/** Makes the card open and close over 10 seconds, so a test can step through its exit. */
function slowMotion() {
	const html = document.documentElement;
	html.style.setProperty('--palta-duration-menu', '10000ms');
	html.style.setProperty('--palta-duration-fast', '10000ms');
	onTestFinished(() => {
		html.style.removeProperty('--palta-duration-menu');
		html.style.removeProperty('--palta-duration-fast');
	});
}

test('closing keeps the card in the DOM, closed and inert, until its exit ends, then removes it', async () => {
	slowMotion();
	await render(HoverCardHarness);
	await quota().click();
	await expect.element(quotaCard()).toHaveAttribute('data-state', 'open');
	const node = quotaCard().element() as HTMLElement;
	finish(node.getAnimations());

	await userEvent.keyboard('{Escape}');
	await expect.element(quotaCard()).toHaveAttribute('data-state', 'closed');
	await expect.poll(() => node.getAnimations().length).toBeGreaterThan(0);
	expect(node.isConnected).toBe(true);
	expect(node.inert).toBe(true);
	expect(quotaCard().element()).toBe(node);

	finish(node.getAnimations());
	await expect.element(quotaCard()).not.toBeInTheDocument();
});
