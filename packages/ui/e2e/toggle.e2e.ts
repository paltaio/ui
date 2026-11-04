import { expect, test, type Locator } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { openForced, probe, still } from './forced-colors.js';
import { blur, example, open } from './gallery.js';
import { pixels } from './tokens.js';

/**
 * The relative luminance, from 0 for black to 1 for white, of the element's fill as it shows over
 * its ancestors, up to the first one with an opaque fill, and the white of the page below them.
 */
const fill = (target: Locator) =>
	target.evaluate((node) => {
		const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
		if (!context) throw new Error('no 2d context');
		const layers = [getComputedStyle(node).backgroundColor];
		for (let el = node.parentElement; el; el = el.parentElement) {
			const color = getComputedStyle(el).backgroundColor;
			layers.push(color);
			context.clearRect(0, 0, 1, 1);
			context.fillStyle = color;
			context.fillRect(0, 0, 1, 1);
			if (context.getImageData(0, 0, 1, 1).data[3] === 255) break;
		}
		layers.push('white');
		for (const color of layers.reverse()) {
			context.fillStyle = color;
			context.fillRect(0, 0, 1, 1);
		}
		const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((byte) => {
			const c = byte / 255;
			return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	});

test.beforeEach(async ({ page }) => {
	await open(page, '/toggle');
});

test('a pressed soft Toggle is lighter than a hovered one', async ({ page }) => {
	const filter = example(page, 'Filter').getByRole('button', { name: /^Waiting on you/ });
	await expect(filter).toHaveAttribute('aria-pressed', 'false');

	await filter.hover();
	await waitForAnimations(filter);
	const hovered = await fill(filter);

	await filter.click();
	await expect(filter).toHaveAttribute('aria-pressed', 'true');
	await blur(page);
	await waitForAnimations(filter);
	const pressed = await fill(filter);
	expect((pressed + 0.05) / (hovered + 0.05)).toBeGreaterThanOrEqual(1.2);
});

test('in forced colors a pressed soft or ghost Toggle looks different from when it is not pressed', async ({
	page
}) => {
	await openForced(page, '/toggle');
	const toggles = example(page, 'Variants').getByRole('button', { name: 'Wrap lines' });
	// Each row holds ghost off, ghost on, soft off, soft on.
	for (const [variant, index] of [
		['ghost', 0],
		['soft', 2]
	] as const) {
		const toggle = toggles.nth(index);
		await toggle.scrollIntoViewIfNeeded();
		await expect(toggle, variant).toHaveAttribute('data-variant', variant);
		await expect(toggle, variant).toHaveAttribute('aria-pressed', 'false');
		const off = await still(toggle);

		await toggle.click();
		await expect(toggle, variant).toHaveAttribute('aria-pressed', 'true');
		expect.soft((await still(toggle)).equals(off), `${variant}: same pixels`).toBe(false);
	}
});

test('in forced colors a focused Toggle has a solid 2px CanvasText outline at the same offset as every focus ring', async ({
	page
}) => {
	await openForced(page, '/toggle');
	const toggles = example(page, 'Variants').getByRole('button', { name: 'Wrap lines' });
	await toggles.nth(1).focus();
	await page.keyboard.press('Shift+Tab');
	const toggle = toggles.nth(0);
	await expect(toggle).toBeFocused();

	const ring = await toggle.evaluate((node) => {
		const s = getComputedStyle(node);
		return {
			visible: node.matches(':focus-visible'),
			style: s.outlineStyle,
			width: s.outlineWidth,
			offset: s.outlineOffset,
			color: s.outlineColor
		};
	});
	const { color } = await probe(page, 'color: CanvasText');
	const offset = `${await pixels(page, '--palta-focus-offset')}px`;
	expect(ring).toEqual({ visible: true, style: 'solid', width: '2px', offset, color });
});
