import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { near, seek } from '../style.test.utils.js';
import DialogPartsHarness from './DialogPartsHarness.test.svelte';
import { dialog, own } from './dialog.test.utils.js';

const initial = { width: innerWidth, height: innerHeight };
afterEach(() => page.viewport(initial.width, initial.height));

test('a dialog mounted open below its sheetBelow width enters as a bottom sheet, from the bottom edge', async () => {
	await page.viewport(390, 844);
	await render(DialogPartsHarness, { sheetBelow: '40rem', duration: 10000 });
	const node = dialog();
	const moving = () =>
		own(node).filter((animation): animation is CSSTransition => animation instanceof CSSTransition);
	await expect.poll(() => moving().length).toBeGreaterThan(0);
	for (const animation of own(node)) animation.pause();
	seek(moving(), 0);
	expect(node.getAttribute('data-side')).toBe('bottom');
	near(node.getBoundingClientRect().top, innerHeight, 'the top at the start of the entry');
});
