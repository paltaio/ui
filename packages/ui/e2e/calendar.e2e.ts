import { expect, test, type Locator } from '@playwright/test';
import { openForced, probe } from './forced-colors.js';
import { example, open } from './gallery.js';

const day = (scope: Locator, date: string) =>
	scope.locator(`[data-slot="calendar-day"][data-day="${date}"]`);

/** The days whose cell has `data-preview`, in page order. */
const preview = (scope: Locator) =>
	scope
		.locator('td[data-preview] [data-slot="calendar-day"]')
		.evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-day')));

test('in a range, the mouse previews from the start to the hovered day, and leaving the calendar clears the preview', async ({
	page
}) => {
	await open(page, '/calendar');
	const range = example(page, 'Range');
	await day(range, '2026-11-12').click();
	await expect(range.locator('output')).toHaveText('2026-11-12');

	await day(range, '2026-11-15').hover();
	await expect
		.poll(() => preview(range))
		.toEqual(['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']);
	await range.locator('output').hover();
	await expect.poll(() => preview(range)).toEqual([]);
});

test('in forced colors, the range start fills with Highlight and the band has Highlight lines', async ({
	page
}) => {
	await openForced(page, '/calendar');
	const range = example(page, 'Range');
	await day(range, '2026-11-12').click();
	await day(range, '2026-11-15').click();
	await expect(range.locator('output')).toHaveText('2026-11-12 - 2026-11-15');
	// The mouse leaves the grid, so no hover look is measured.
	await page.mouse.move(0, 0);

	const { backgroundColor: highlight } = await probe(page, 'background-color: Highlight');
	await expect(day(range, '2026-11-12')).toHaveCSS('background-color', highlight);

	const middle = day(range, '2026-11-13').locator('xpath=ancestor::td[1]');
	const edges = await middle.evaluate((cell) => {
		const s = getComputedStyle(cell);
		return [
			[s.borderTopStyle, s.borderTopWidth, s.borderTopColor],
			[s.borderBottomStyle, s.borderBottomWidth, s.borderBottomColor]
		];
	});
	expect(edges).toEqual([
		['solid', '1px', highlight],
		['solid', '1px', highlight]
	]);
});
