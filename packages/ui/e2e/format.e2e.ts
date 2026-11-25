import { expect, test, type Page } from '@playwright/test';
import { example, serverRendered } from './gallery.js';

/**
 * The text of the times that read against the page's fixed `now`: every time in "Relative times"
 * and the Started times of the Backups table.
 */
async function fixedTimes(page: Page) {
	const relative = await example(page, 'Relative times')
		.locator('time[data-slot="time"]')
		.allTextContents();
	const table = example(page, 'Times in a table').getByRole('table', { name: 'Backups' });
	const headers = await table.getByRole('columnheader').allTextContents();
	const column = headers.findIndex((text) => text.trim() === 'Started');
	expect(column, 'the Backups table has a Started column').toBeGreaterThanOrEqual(0);
	const started = await table
		.locator(`tbody td:nth-child(${column + 1}) time[data-slot="time"]`)
		.allTextContents();
	expect(relative.length).toBeGreaterThan(0);
	expect(started.length).toBeGreaterThan(0);
	return { relative, started };
}

// The browser's clock runs a day ahead of the server's, in a time zone far from it, so text
// formatted against the browser's own time differs from the server's.
test.use({ timezoneId: 'Pacific/Kiritimati' });

test('relative times read the same before and after the page hydrates', async ({ page }) => {
	await page.clock.setFixedTime(Date.now() + 86_400_000);
	const release = await serverRendered(page, '/format');
	const before = await fixedTimes(page);
	expect(Object.values(before).flat().every(Boolean)).toBe(true);

	release();
	await page.waitForLoadState('networkidle');
	expect(await fixedTimes(page)).toEqual(before);
});
