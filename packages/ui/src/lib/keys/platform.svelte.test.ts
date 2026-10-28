import { expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import BindingHarness from './BindingHarness.test.svelte';
import { caps, send } from './hotkeys.test.utils.js';

test('without a Config platform, an Apple navigator.platform shows Command after mount', async () => {
	Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
	onTestFinished(() => {
		Reflect.deleteProperty(navigator, 'platform');
	});
	await render(BindingHarness, { shortcut: send });

	const keyshortcuts = page.getByTestId('keyshortcuts');
	await expect.poll(() => keyshortcuts.element().textContent).toBe('Meta+Enter');
	expect(caps(page.getByTestId('kbd').element())).toEqual(['⌘↩']);
});
