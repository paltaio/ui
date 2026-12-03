import { expect, test, type Locator, type Page } from '@playwright/test';
import { overflows } from './dom.js';
import { example, open, pageFits } from './gallery.js';
import { rect } from './geometry.js';
import { hitAt } from './pointer.js';

declare global {
	interface Window {
		/** The sum of the page's layout shifts so far, kept by the load tests. */
		layoutShift?: number;
	}
}

const hostsExample = (page: Page) => example(page, 'Sorting, selection, and row menus');
const hosts = (page: Page) => hostsExample(page).getByRole('table', { name: 'Hosts' });

/** Whether the element paints: not hidden, and neither it nor an ancestor at opacity 0. */
const paints = (target: Locator) =>
	target.evaluate((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));

const viewportOf = (table: Locator) =>
	table.locator('xpath=ancestor::*[@data-slot="scroll-area-viewport"][1]');

async function rest(page: Page) {
	await page.mouse.move(2, 2);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/table');
});

test.describe('row actions', () => {
	test('show while the pointer is over the row', async ({ page }) => {
		const table = hosts(page);
		const web01 = table.getByRole('button', { name: 'Actions for web-01' });
		const web02 = table.getByRole('button', { name: 'Actions for web-02' });
		await rest(page);
		await expect.poll(() => paints(web01)).toBe(false);

		await table.getByRole('cell', { name: 'web-01', exact: true }).hover();
		await expect.poll(() => paints(web01)).toBe(true);
		await expect.poll(() => paints(web02)).toBe(false);

		await rest(page);
		await expect.poll(() => paints(web01)).toBe(false);
	});

	test('show while a control in the row or the cell has keyboard focus', async ({ page }) => {
		const table = hosts(page);
		await rest(page);
		await table.getByRole('button', { name: 'Size' }).focus();
		await page.keyboard.press('Tab');
		const name = await page.evaluate(
			() => document.activeElement?.getAttribute('aria-label')?.replace('Select ', '') ?? ''
		);
		expect(name).not.toBe('');
		const actions = table.getByRole('button', { name: `Actions for ${name}` });
		await expect.poll(() => paints(actions)).toBe(true);

		await page.keyboard.press('Tab');
		await expect(actions).toBeFocused();
		await expect.poll(() => paints(actions)).toBe(true);

		await page.keyboard.press('Tab');
		await expect.poll(() => paints(actions)).toBe(false);
	});
});

test.describe('layout', () => {
	test('the sticky header stays at the top while the rows scroll under it', async ({ page }) => {
		const table = example(page, 'Sticky header').getByRole('table', { name: 'Fleet' });
		const viewport = viewportOf(table);
		await expect(viewport).toHaveAttribute('tabindex', '0');

		await viewport.focus();
		// WebKit scrolls a focused element into view from a timer, and a key that scrolls before the
		// timer fires cancels it.
		await expect(viewport).toBeInViewport();
		await page.keyboard.press('PageDown');
		await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);

		const layout = await table.evaluate((el) => {
			const viewport = el.closest('[data-slot="scroll-area-viewport"]');
			const head = el.querySelector('thead th');
			if (!viewport || !head) throw new Error('missing parts');
			const v = viewport.getBoundingClientRect();
			const h = head.getBoundingClientRect();
			const hit = document.elementFromPoint(h.left + h.width / 2, h.top + h.height / 2);
			return {
				offset: h.top - v.top,
				onTop: hit !== null && head.contains(hit)
			};
		});
		expect(Math.abs(layout.offset)).toBeLessThanOrEqual(1);
		expect(layout.onTop).toBe(true);
	});

	test('a table wider than its container scrolls inside it and never widens the page', async ({
		page
	}) => {
		const table = example(page, 'Narrow container').getByRole('table', {
			name: 'Hosts in a narrow panel'
		});
		const viewport = viewportOf(table);
		expect(await overflows(viewport)).toBe(true);
		await expect(viewport).toHaveAttribute('tabindex', '0');
		await viewport.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
		expect(await pageFits(page)).toBe(true);
	});
});

test.describe('load', () => {
	for (const width of [1280, 390]) {
		// Tagged @motion: on a loaded machine the fonts can arrive after the first layout, so it
		// runs in the pass that runs one test at a time.
		test(
			`the page does not shift once its fonts arrive, at ${width}px`,
			{ tag: '@motion' },
			async ({ browser, baseURL, page: loaded }) => {
				const supported = await loaded.evaluate(() =>
					PerformanceObserver.supportedEntryTypes.includes('layout-shift')
				);
				test.skip(!supported, 'the engine reports no layout shifts');
				const context = await browser.newContext({ baseURL, viewport: { width, height: 900 } });
				try {
					const page = await context.newPage();
					await page.addInitScript(() => {
						window.layoutShift = 0;
						new PerformanceObserver((list) => {
							for (const entry of list.getEntries())
								if ('value' in entry && typeof entry.value === 'number')
									window.layoutShift = (window.layoutShift ?? 0) + entry.value;
						}).observe({ type: 'layout-shift', buffered: true });
					});
					await page.goto('/table');
					const total = await page.evaluate(async () => {
						await document.fonts.ready;
						for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
						return window.layoutShift;
					});
					expect(total).toBe(0);
				} finally {
					await context.close();
				}
			}
		);
	}
});

test.describe('touch', () => {
	test('row actions always show on a touch screen', { tag: '@touch' }, async ({ page }) => {
		const actions = hosts(page).getByRole('button', { name: 'Actions for web-01' });
		await actions.scrollIntoViewIfNeeded();
		await expect.poll(() => paints(actions)).toBe(true);
	});

	test(
		'a tap 1px inside the top of a row, above a link in a cell, follows the link',
		{ tag: '@touch' },
		async ({ page }) => {
			const link = example(page, 'Links in cells')
				.getByRole('link', { name: 'nightly-2026-11-17', exact: true })
				.first();
			await link.scrollIntoViewIfNeeded();
			const href = new URL((await link.getAttribute('href')) ?? '', page.url()).href;
			const l = await rect(link);
			const row = await rect(link.locator('xpath=ancestor::tr[1]'));
			const p = { x: l.x + l.width / 2, y: row.y + 1 };

			expect(await hitAt(link, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(page).toHaveURL(href);
		}
	);

	test(
		'a tap 3px above a sort button, in the header row, sorts its column',
		{ tag: '@touch' },
		async ({ page }) => {
			const head = hosts(page).getByRole('columnheader', { name: 'Region', exact: true });
			const sort = head.getByRole('button');
			await sort.scrollIntoViewIfNeeded();
			const before = await head.getAttribute('aria-sort');
			expect(before).not.toBeNull();
			const b = await rect(sort);
			const p = { x: b.x + b.width / 2, y: b.y - 3 };

			expect(await hitAt(sort, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(head).not.toHaveAttribute('aria-sort', before!);
		}
	);
});
