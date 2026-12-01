import { expect, test } from '@playwright/test';
import { galleryRoot, serverRendered } from './gallery.js';
import { boxes } from './geometry.js';
import { inset as galleryInset } from './overlay.js';

// Chromium can raster part of a tile over what it drew there before, which leaves an anti-aliased
// edge one color level off a full raster of the same page, so it rasters whole tiles here.
test.use({
	launchOptions: [
		async ({ browserName, launchOptions }, use) =>
			use(
				browserName === 'chromium'
					? { ...launchOptions, args: [...(launchOptions.args ?? []), '--disable-partial-raster'] }
					: launchOptions
			),
		{ scope: 'worker' }
	]
});

test('hydrating below the breakpoint moves nothing on screen', async ({ page, browserName }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const release = await serverRendered(page, '/sidebar');
	const parts = galleryInset(page).locator('header, main, h1, h2, section');
	const layout = await boxes(parts);
	// A screenshot waits for an animation frame, which WebKit holds until the load event here.
	const screenshots = browserName !== 'webkit';
	// Transitions the page starts as it loads can still be running; this shows where they end.
	const before = screenshots ? await page.screenshot({ animations: 'disabled' }) : null;
	release();
	await expect(galleryRoot(page)).toHaveAttribute('data-sheet', /.*/);
	await page.waitForLoadState('networkidle');
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	expect(await boxes(parts)).toEqual(layout);
	if (before) {
		const after = await page.screenshot();
		expect(after.equals(before), 'the screenshots before and after hydration match').toBe(true);
	}
});
