import { expect, test, type Page } from '@playwright/test';
import { serverRendered } from './gallery.js';

/** The text of every relative time on the page: those with the full date in their title. */
const relativeTimes = (page: Page) =>
	page.locator('main time[title]').evaluateAll((times) => times.map((time) => time.textContent));

// The browser's clock runs a day ahead of the server's, in a time zone far from it, so text
// formatted against the browser's own time differs from the server's.
test.use({ timezoneId: 'Pacific/Kiritimati' });

test('relative times read the same before and after the page hydrates', async ({ page }) => {
	await page.clock.setFixedTime(Date.now() + 86_400_000);
	const release = await serverRendered(page, '/format');
	const before = await relativeTimes(page);
	expect(before.length).toBeGreaterThan(0);
	expect(before.every(Boolean)).toBe(true);

	release();
	await page.waitForLoadState('networkidle');
	expect(await relativeTimes(page)).toEqual(before);
});
