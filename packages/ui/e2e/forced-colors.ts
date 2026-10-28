import { test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { open } from './gallery.js';

/** Opens a gallery page in forced colors, or skips the test where the engine cannot emulate them. */
export async function openForced(page: Page, path: string) {
	await page.emulateMedia({ forcedColors: 'active' });
	await open(page, path);
	// WebKit matches the media query but paints the page's own colors.
	const forced = await page.evaluate(() => {
		const probe = document.createElement('div');
		probe.style.backgroundColor = 'rgb(1, 2, 3)';
		document.body.append(probe);
		const painted = getComputedStyle(probe).backgroundColor;
		probe.remove();
		return matchMedia('(forced-colors: active)').matches && painted !== 'rgb(1, 2, 3)';
	});
	test.skip(!forced, 'the engine does not emulate forced colors');
}

/**
 * A screenshot of the element at rest: nothing focused, the pointer in the corner of the page and
 * every transition done. The page does not scroll, so two shots of one element line up.
 */
export async function still(target: Locator) {
	const page = target.page();
	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	await page.mouse.move(0, 0);
	await waitForAnimations(target);
	return target.screenshot({ animations: 'disabled' });
}
