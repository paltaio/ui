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
const mainBar = (page: Page) =>
	example(page, 'Bottom bar').getByRole('navigation', { name: 'Main', exact: true });
const libraryBar = (page: Page) =>
	example(page, 'Bottom bar without icons').getByRole('navigation', {
		name: 'Library',
		exact: true
	});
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

/**
 * Opens the More sheet with `press`, closes it with Escape and expects focus back on the button.
 * The button is found by its slot, since the page behind an open sheet has no roles.
 */
async function openMoreAndEscape(page: Page, press: (more: Locator) => Promise<void>) {
	const more = mainBar(page).locator('[data-slot="nav-tabs-button"]');
	const sheet = page.getByRole('dialog', { name: 'More', exact: true });
	// Safari does not focus a button on a click or a tap. The WebKit the tests run in does, so the
	// press is kept from moving focus.
	await more.evaluate((el) => el.addEventListener('mousedown', (event) => event.preventDefault()));
	await press(more);
	await expect(sheet).toBeVisible();
	await expect(more).not.toBeFocused();
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await expect(more).toBeFocused();
}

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

test('a click on More opens the sheet, and Escape closes it and returns focus to More', async ({
	page
}) => {
	await openMoreAndEscape(page, (more) => more.click());
});

test.describe('touch', () => {
	test(
		'a tap on More opens the sheet, and Escape closes it and returns focus to More',
		{
			tag: '@touch'
		},
		async ({ page }) => {
			await openMoreAndEscape(page, (more) => more.tap());
		}
	);

	test.describe('at 320px', () => {
		test.use({ viewport: { width: 320, height: 640 } });

		test(
			'every target of a bar is at least 44px both ways, and the page does not scroll sideways',
			{
				tag: '@touch'
			},
			async ({ page }) => {
				for (const [bar, count] of [
					[mainBar(page), 5],
					[libraryBar(page), 3]
				] as const) {
					const targets = await boxes(bar.locator('a, button'));
					expect(targets).toHaveLength(count);
					for (const [index, { width, height }] of targets.entries()) {
						expect(width, `width of target ${index + 1} of ${count}`).toBeGreaterThanOrEqual(44);
						expect(height, `height of target ${index + 1} of ${count}`).toBeGreaterThanOrEqual(44);
					}
				}
				expect(await pageFits(page)).toBe(true);
			}
		);
	});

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

	test('the current cell of a bar is Highlight with HighlightText, an idle cell is not, hovered or at rest, and the line on top is drawn', async ({
		page
	}) => {
		await openForced(page, '/nav-tabs');
		const bar = mainBar(page);
		await bar.scrollIntoViewIfNeeded();
		await expect(current(bar)).toHaveText(['Overview']);
		await page.mouse.move(0, 0);
		await waitForStillPage(page);
		const canvas = await painted(page, 'Canvas');
		const highlight = await painted(page, 'Canvas', 'Highlight');
		const near = (pixel: number[], color: number[]) =>
			pixel.every((channel, index) => Math.abs(channel - color[index]) <= 3);

		/** The fill of a cell, between its start edge and its centered icon and label. */
		const fill = async (cell: Locator) => {
			const box = await rect(cell);
			return colorAt(page, { x: box.x + 4, y: box.y + box.height / 2 });
		};
		const overview = link(bar, 'Overview');
		expect(near(await fill(overview), highlight), 'the current cell').toBe(true);
		const sessions = bar.getByRole('link', { name: /^Sessions\b/ });
		expect(near(await fill(sessions), canvas), 'an idle cell').toBe(true);
		const highlightText = await probe(page, 'forced-color-adjust: none; color: HighlightText');
		await expect(overview.locator('[data-slot="nav-tabs-label"]')).toHaveCSS(
			'color',
			highlightText.color
		);

		const barBox = await rect(bar);
		const top = await colorAt(page, { x: center(barBox).x, y: barBox.y + 0.5 });
		expect(near(top, await painted(page, 'CanvasText')), 'the line on top').toBe(true);

		const more = bar.getByRole('button', { name: 'More', exact: true });
		await more.hover();
		await waitForStillPage(page);
		expect(near(await fill(more), canvas), 'the hovered button').toBe(true);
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
