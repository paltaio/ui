import { test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { open } from './gallery.js';

/** Opens a gallery page in forced colors, or skips the test where the engine cannot emulate them. */
export async function openForced(page: Page, path: string) {
	await page.emulateMedia({ forcedColors: 'active' });
	await open(page, path);
	// WebKit matches the media query but paints the page's own colors.
	const matches = await page.evaluate(() => matchMedia('(forced-colors: active)').matches);
	const { backgroundColor } = await probe(page, 'background-color: rgb(1, 2, 3)');
	test.skip(
		!matches || backgroundColor === 'rgb(1, 2, 3)',
		'the engine does not emulate forced colors'
	);
}

/** The background and text colors an element with the inline `style` computes to on the page. */
export const probe = (page: Page, style: string) =>
	page.evaluate((css) => {
		const el = document.createElement('div');
		el.style.cssText = css;
		document.body.append(el);
		const { backgroundColor, color } = getComputedStyle(el);
		el.remove();
		return { backgroundColor, color };
	}, style);

/**
 * A screenshot of the element at rest: nothing focused, the pointer in the corner of the page and
 * every transition done. The page does not scroll, so two shots of one element line up. The
 * elements in `mask` are painted over with one flat color.
 */
export async function still(target: Locator, mask: Locator[] = []) {
	const page = target.page();
	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	await page.mouse.move(0, 0);
	await waitForAnimations(target);
	return target.screenshot({ animations: 'disabled', mask });
}
