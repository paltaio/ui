import { expect, test } from '@playwright/test';
import { example, open } from './gallery.js';
import { visibleBox } from './geometry.js';

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('a tap 19px above the middle of a lineage crumb, inside its hit area, follows the link', async ({
		page
	}) => {
		await open(page, '/page-header');
		const link = example(page, 'Session')
			.getByRole('navigation', { name: 'Lineage' })
			.getByRole('link')
			.first();
		await link.scrollIntoViewIfNeeded();
		const href = await link.getAttribute('href');
		const url = new URL(href ?? '', page.url()).href;
		const box = await visibleBox(link);
		const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 - 19 };
		// Chromium moves a tap that lands near a link onto it, so the hit test is checked first.
		const hit = await page.evaluate(
			({ x, y }) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href') ?? null,
			point
		);
		expect(hit, 'the point is inside the link').toBe(href);
		await page.touchscreen.tap(point.x, point.y);
		await expect(page).toHaveURL(url);
	});
});
