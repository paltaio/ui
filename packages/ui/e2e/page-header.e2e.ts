import { expect, test, type Page } from '@playwright/test';
import { allowClipboard, settledWrite, spyOnClipboard } from './clipboard.js';
import { example, open } from './gallery.js';
import { center, visibleBox } from './geometry.js';
import { countClicks, hitAt } from './pointer.js';

const runId = '7f3c9a12e4b84d1f';
const objectPage = (page: Page) => example(page, 'Object page');
const runsHelp = (page: Page) => page.getByRole('dialog', { name: 'Runs' });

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

	test('a tap on the help button beside a title shows the help text, and a tap outside closes it', async ({
		page
	}) => {
		await open(page, '/page-header');
		const region = objectPage(page);
		const help = region.getByRole('button', { name: 'About runs', exact: true });

		await help.scrollIntoViewIfNeeded();
		await help.tap();
		await expect(runsHelp(page)).toBeVisible();
		await expect(runsHelp(page)).toContainText('A run is one execution of a pipeline.');
		await region.getByRole('heading', { name: 'Object page', exact: true }).tap();
		await expect(runsHelp(page)).toHaveCount(0);
	});

	test('a tap at the middle of the copy button in the caption copies the run ID', async ({
		page,
		context,
		browserName
	}) => {
		await allowClipboard(context, browserName);
		await spyOnClipboard(page);
		await open(page, '/page-header');
		const copy = objectPage(page).getByRole('button', { name: 'Copy run ID', exact: true });
		await copy.scrollIntoViewIfNeeded();
		const point = center(await visibleBox(copy));
		const hit = await page.evaluate(
			({ x, y }) =>
				document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label') ?? null,
			point
		);
		expect(hit, 'the middle of the button is the button').toBe('Copy run ID');

		await page.touchscreen.tap(point.x, point.y);
		const write = await settledWrite(page);
		expect(write.text).toBe(runId);
		await expect(copy).toHaveAttribute('data-state', write.ok ? 'copied' : 'failed');
	});

	test('where the actions wrap, a tap 1px inside the bottom of a button in the first row, above one in the second, lands on the first', async ({
		page
	}) => {
		await open(page, '/page-header');
		const buttons = example(page, 'Phone').locator(
			'[data-slot="page-header-actions"] [data-slot="button"]'
		);
		await example(page, 'Phone').scrollIntoViewIfNeeded();
		// A button with another one below it in the same actions, their columns overlapping.
		const pair = await buttons.evaluateAll((els) => {
			for (const [i, upper] of els.entries()) {
				const a = upper.getBoundingClientRect();
				for (const [j, lower] of els.entries()) {
					const b = lower.getBoundingClientRect();
					const sameActions =
						upper.closest('[data-slot="page-header-actions"]') ===
						lower.closest('[data-slot="page-header-actions"]');
					const left = Math.max(a.left, b.left);
					const right = Math.min(a.right, b.right);
					if (sameActions && b.top >= a.bottom && right - left >= 2) {
						return { upper: i, lower: j, x: (left + right) / 2 };
					}
				}
			}
			return null;
		});
		if (!pair) throw new Error('no page header on "Phone" has actions that wrap to a second row');
		const upper = buttons.nth(pair.upper);
		const lower = buttons.nth(pair.lower);
		await upper.scrollIntoViewIfNeeded();
		const b = await visibleBox(upper);
		const p = { x: pair.x, y: b.y + b.height - 1 };
		const upperClicks = await countClicks(upper);
		const lowerClicks = await countClicks(lower);

		expect(await hitAt(upper, p)).toBe(true);
		await page.touchscreen.tap(p.x, p.y);
		await expect.poll(upperClicks).toBe(1);
		expect(await lowerClicks()).toBe(0);
	});
});
