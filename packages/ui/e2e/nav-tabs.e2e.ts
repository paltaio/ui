import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import { openForced, probe } from './forced-colors.js';
import { example, open, pageFits } from './gallery.js';
import { boxes, center, rect, within } from './geometry.js';
import { colorAt } from './paint.js';
import { pixels } from './tokens.js';

const people = (page: Page) =>
	example(page, 'Section pages').getByRole('navigation', { name: 'People', exact: true });
const projectRow = (page: Page) =>
	example(page, 'Many pages').getByRole('navigation', { name: 'Project', exact: true });
const link = (nav: Locator, name: string) => nav.getByRole('link', { name, exact: true });
const current = (nav: Locator) => nav.locator('[aria-current="page"]');

/** System colors painted in order, the last on top, as RGB bytes. */
const painted = (page: Page, ...colors: string[]) =>
	page.evaluate((colors) => {
		const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
		if (!context) throw new Error('no 2d context');
		const swatch = document.createElement('div');
		swatch.style.setProperty('forced-color-adjust', 'none');
		document.body.append(swatch);
		for (const color of colors) {
			swatch.style.backgroundColor = color;
			context.fillStyle = getComputedStyle(swatch).backgroundColor;
			context.fillRect(0, 0, 1, 1);
		}
		swatch.remove();
		return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
	}, colors);

test.beforeEach(async ({ page }) => {
	await open(page, '/nav-tabs');
});

test.describe('at 390px', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('the Many pages row wraps, every link stays inside the nav and the window, and the page does not scroll sideways', async ({
		page
	}) => {
		const row = projectRow(page);
		const navBox = await rect(row);
		const links = await boxes(row.getByRole('link'));
		expect(links).toHaveLength(6);
		expect(new Set(links.map((box) => Math.round(box.y))).size, 'rows').toBeGreaterThan(1);
		for (const [index, box] of links.entries()) {
			expect(within(box, navBox), `link ${index + 1} inside the nav`).toBe(true);
			expect(box.x, `link ${index + 1} start`).toBeGreaterThanOrEqual(-0.5);
			expect(box.x + box.width, `link ${index + 1} end`).toBeLessThanOrEqual(390.5);
		}
		expect(await pageFits(page)).toBe(true);
	});
});

test.describe('touch', () => {
	test('links are as tall as a row', { tag: '@touch' }, async ({ page }) => {
		const nav = people(page);
		await nav.scrollIntoViewIfNeeded();
		const row = await pixels(page, '--palta-row-h');
		for (const box of await boxes(nav.getByRole('link'))) {
			expect(Math.abs(box.height - row), `${box.height} vs ${row}`).toBeLessThanOrEqual(0.5);
		}
	});
});

test.describe('forced colors', () => {
	test('the line under the current link and the rule under the row are drawn', async ({ page }) => {
		await openForced(page, '/nav-tabs');
		const nav = people(page);
		await nav.scrollIntoViewIfNeeded();
		await expect(current(nav)).toHaveText(['Members']);
		// Highlight can be translucent (headless Chromium's is), so the line is compared as it
		// paints over the rule under it.
		const line = await painted(page, 'CanvasText', 'Highlight');
		const canvasText = await painted(page, 'CanvasText');
		const near = (pixel: number[], color: number[]) =>
			pixel.every((channel, index) => Math.abs(channel - color[index]) <= 3);

		const navBox = await rect(nav);
		// The last row of pixels in the nav.
		const y = navBox.y + navBox.height - 0.5;
		const under = async (x: number) => [...(await colorAt(page, { x, y }))];
		const members = center(await rect(link(nav, 'Members'))).x;
		const teams = center(await rect(link(nav, 'Teams'))).x;
		expect(near(await under(members), line), 'the line under Members').toBe(true);
		expect(near(await under(teams), canvasText), 'the rule under Teams').toBe(true);
	});

	test('the dot on a link is LinkText', async ({ page }) => {
		await openForced(page, '/nav-tabs');
		const linkText = (await probe(page, 'forced-color-adjust: none; color: LinkText')).color;
		const nav = example(page, 'Counts').getByRole('navigation', { name: 'Worker', exact: true });
		const dot = nav
			.getByRole('link', { name: /^Logs\b/ })
			.locator('[data-slot="nav-tabs-mark"] [data-slot="count-dot"]');
		await expect(dot).toBeVisible();
		await page.mouse.move(0, 0);
		await waitForStillPage(page);
		expect(await dot.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(linkText);
	});
});
