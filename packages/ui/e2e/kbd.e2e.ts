import { expect, test, type Locator } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { example, open } from './gallery.js';
import { rect } from './geometry.js';
import { decode } from './paint.js';

test.use({ deviceScaleFactor: 3 });

/**
 * The top and bottom of the ink of a key cap's glyph, in CSS pixels from the top of the cap: the
 * first and last rows inside the cap's 1px edge where a pixel differs from the cap's fill. The cap
 * holds one narrow glyph.
 */
async function inkOf(cap: Locator) {
	const page = cap.page();
	await cap.scrollIntoViewIfNeeded();
	await page.mouse.move(0, 0);
	await waitForAnimations(cap);
	const { height } = await rect(cap);
	const image = await decode(page, await cap.screenshot({ animations: 'disabled' }));
	const scale = image.height / height;
	const at = (x: number, y: number) =>
		image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3);
	// Rows a device pixel clear of the edge, and the middle half of the columns, clear of the
	// rounded corners. The glyph is centered.
	const inside = Math.ceil(scale) + 1;
	const ys = Array.from({ length: image.height - 2 * inside }, (_, i) => inside + i);
	const xs = Array.from(
		{ length: Math.ceil(image.width / 2) },
		(_, i) => Math.floor(image.width / 4) + i
	);
	// The fill is the color most of that area has.
	const counts = new Map<string, number>();
	for (const y of ys) {
		for (const x of xs) {
			const key = at(x, y).join();
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
	}
	const fill = [...counts]
		.reduce((a, b) => (b[1] > a[1] ? b : a))[0]
		.split(',')
		.map(Number);
	const rows = ys.filter((y) => xs.some((x) => at(x, y).some((c, i) => Math.abs(c - fill[i]) > 6)));
	expect(rows.length, 'the cap shows no glyph').toBeGreaterThan(0);
	return { top: rows[0] / scale, bottom: (rows.at(-1)! + 1) / scale, height };
}

test('the ink of a backtick cap centers in the middle third of the cap', async ({ page }) => {
	await open(page, '/hotkeys');
	const cap = example(page, 'Settings')
		.locator('li[data-id="app.log"] [data-slot="kbd-key"]')
		.filter({ hasText: '`' });
	const { top, bottom, height } = await inkOf(cap);
	expect(
		Math.abs((top + bottom) / 2 - height / 2),
		`ink from ${top}px to ${bottom}px of a ${height}px cap`
	).toBeLessThanOrEqual(height / 6);
});
