import { expect, test, type Page } from '@playwright/test';
import { example, open, serverRendered } from './gallery.js';

const shell = (page: Page) => example(page, 'App shell');
/** The details panel's tabs, in place beside the page. */
const inPlace = (page: Page) => shell(page).getByRole('tablist', { name: 'Details' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Details' });
const toggle = (page: Page) => shell(page).getByRole('button', { name: 'Toggle details' });

/** The viewport width below which the details are a sheet, from the token. */
async function breakpoint() {
	const { breakpoints } = await import('@paltaio/ui-tokens/breakpoints');
	return parseFloat(breakpoints.panel);
}

test('on a phone the details are hidden from the first paint and stay hidden once hydrated', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const release = await serverRendered(page, '/resizable');
	await expect(inPlace(page)).toBeHidden();

	release();
	await page.waitForLoadState('networkidle');
	await expect(inPlace(page)).toBeHidden();
	await expect(sheet(page)).toHaveCount(0);
});

test('after a resize from below the token width to it, the details show in place and the sheet is gone', async ({
	page
}) => {
	const px = await breakpoint();
	await page.setViewportSize({ width: 1024, height: 844 });
	await open(page, '/resizable');
	await expect(inPlace(page)).toBeVisible();

	await page.setViewportSize({ width: px - 1, height: 844 });
	await expect(inPlace(page)).toBeHidden();
	await toggle(page).click();
	await expect(sheet(page)).toBeVisible();

	await page.setViewportSize({ width: px, height: 844 });
	await expect(sheet(page)).toHaveCount(0);
	await expect(inPlace(page)).toBeVisible();
});
