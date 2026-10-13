import type { Page } from '@playwright/test';

/**
 * Opens a gallery page once it is hydrated and its fonts are in. Hydration leaves no mark in the
 * DOM, so this waits for the network to go quiet after the page's scripts load.
 */
export async function open(page: Page, path: string) {
	await page.goto(path, { waitUntil: 'networkidle' });
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

/** The example section of a gallery page with this title. */
export const example = (page: Page, title: string) =>
	page.getByRole('region', { name: title, exact: true });

/** Moves focus out of the examples with a click on the page heading. */
export async function blur(page: Page) {
	await page.locator('h1').click();
}

/** Whether the page fits the window's width, with nothing to scroll sideways. */
export const pageFits = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
