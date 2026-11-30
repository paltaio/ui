import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { waitForAnimations, waitForStillPage } from './animation.js';
import { openForced } from './forced-colors.js';
import { example, open, pageFits, pages } from './gallery.js';
import { box, center, rect, type Point } from './geometry.js';
import { decode } from './paint.js';
import { closedDetailsButton } from './table.js';
import { pixels, rgba } from './tokens.js';

const routes = new URL('../src/routes/', import.meta.url);

/** Whether a component file of the gallery page at `path` renders a Table. */
function rendersTable(path: string) {
	const dir = new URL(`.${path}/`, routes);
	if (path === '/' || !existsSync(dir)) return false;
	return readdirSync(dir, { recursive: true, encoding: 'utf8' })
		.filter((file) => file.endsWith('.svelte') && !file.endsWith('.test.svelte'))
		.some((file) => readFileSync(new URL(file, dir), 'utf8').includes('<Table.Root'));
}

const tablePages = pages.filter(({ path }) => rendersTable(path));
if (!tablePages.some(({ path }) => path === '/table')) throw new Error('/table renders no Table');

const groupsTable = (page: Page) => example(page, 'Groups').getByRole('table');

test.describe('at 390px wide', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	for (const { path } of tablePages) {
		test(`on ${path} every stack table shows stacked, no plain table reaches past its frame and no example overflows the page`, async ({
			page
		}) => {
			await open(page, path);
			const layouts = await page.evaluate(() =>
				[...document.querySelectorAll('table[data-stack]')].map(
					(table) => getComputedStyle((table as HTMLTableElement).tBodies[0]).display
				)
			);
			for (const [i, display] of layouts.entries())
				expect(display, `stack table ${i + 1}, its first body`).toBe('block');
			// A frame that does not clip lets a table's reach out past its edge without widening the
			// page.
			const past = await page.evaluate(() =>
				[
					...document.querySelectorAll('.frame .palta-table-container[data-variant="plain"]')
				].flatMap((container, i) => {
					const own = container.getBoundingClientRect();
					const frame = container.closest('.frame')!.getBoundingClientRect();
					const table = container.querySelector('table');
					const name =
						table?.getAttribute('aria-label') ||
						table?.caption?.textContent?.trim() ||
						`plain table ${i + 1} in a frame`;
					return own.left < frame.left - 0.5 || own.right > frame.right + 0.5
						? [`${name}: ${own.left} to ${own.right} in a frame ${frame.left} to ${frame.right}`]
						: [];
				})
			);
			expect(past, 'plain tables past their frame').toEqual([]);
			expect(await pageFits(page)).toBe(true);
		});
	}

	test.describe('on /table', () => {
		test.beforeEach(async ({ page }) => {
			await open(page, '/table');
		});

		test('in the stacked Groups example the state and the facts on the second line keep --palta-space-3 between them, whatever their order in the markup', async ({
			page
		}) => {
			const table = groupsTable(page);
			await table.scrollIntoViewIfNeeded();
			const gap = await pixels(page, '--palta-space-3');
			// For each of the first items, the space between the contents of neighbors on the state's
			// line, left to right.
			const gaps = await table.evaluate((el) => {
				const contentBox = (cell: Element) => {
					const range = document.createRange();
					range.selectNodeContents(cell);
					return range.getBoundingClientRect();
				};
				const items = [...el.querySelectorAll('[data-slot="table-group"] > .palta-table-row')];
				return items.slice(0, 3).map((item) => {
					const state = item.querySelector('[data-stack="state"]')!.getBoundingClientRect();
					const line = [...item.querySelectorAll('[data-stack="state"], [data-stack="fact"]')]
						.filter((cell) => {
							const box = cell.getBoundingClientRect();
							return box.top < state.bottom - 0.5 && state.top < box.bottom - 0.5;
						})
						.map(contentBox)
						.sort((a, b) => a.left - b.left);
					return line.slice(1).map((box, i) => box.left - line[i].right);
				});
			});
			for (const [i, item] of gaps.entries()) {
				expect(item.length, `item ${i + 1}: cells beside the state`).toBeGreaterThan(0);
				for (const value of item)
					expect(Math.abs(value - gap), `item ${i + 1}: ${value}`).toBeLessThanOrEqual(1);
			}
		});

		test('the stacked Groups example, whose heads hold no sort button or checkbox, shows no header band and keeps its heads in the accessibility tree', async ({
			page
		}) => {
			const table = groupsTable(page);
			await table.scrollIntoViewIfNeeded();
			const head = table.locator('thead > tr');
			const own = await box(head);
			expect(Math.min(own.width, own.height), 'the header row').toBeLessThanOrEqual(1);
			for (const name of ['Time', 'Level', 'Source', 'Message', 'Event'])
				await expect(table.getByRole('columnheader', { name, exact: true })).toHaveCount(1);
		});

		test('after a Tab to the filter in the plain event log caption, its whole focus ring shows', async ({
			page
		}) => {
			const log = example(page, 'Compact, with a caption, for an event log').locator(
				'table[data-variant="plain"]'
			);
			const filter = log.locator('caption').getByRole('combobox', { name: 'Level', exact: true });
			await page.mouse.move(0, 0);
			// A Tab back onto the filter focuses it from the keyboard, whatever comes before it.
			await filter.focus();
			await page.keyboard.press('Shift+Tab');
			await page.keyboard.press('Tab');
			await expect(filter).toBeFocused();
			await expect(filter).toBeInViewport();
			await waitForStillPage(page);
			expect(await filter.evaluate((el) => el.matches(':focus-visible'))).toBe(true);

			const [r, g, b, a] = await rgba(page, 'var(--palta-color-focus)');
			const own = await rect(filter);
			const margin = 6;
			const x = Math.floor(own.x) - margin;
			const y = Math.floor(own.y) - margin;
			const clip = {
				x,
				y,
				width: Math.ceil(own.x + own.width) + margin - x,
				height: Math.ceil(own.y + own.height) + margin - y
			};
			const image = await decode(page, await page.screenshot({ clip, animations: 'disabled' }));
			const scale = image.width / clip.width;
			const at = ({ x: px, y: py }: Point) => {
				const i =
					(Math.floor((py - clip.y) * scale) * image.width + Math.floor((px - clip.x) * scale)) * 4;
				return image.data.slice(i, i + 3);
			};
			// The ring spans 2px to 4px outside the box, so the pixel 3px outside a side is on it and
			// the one 5px outside is past it, whatever the box's fractions. On the ring, the focus
			// color covers what is past it.
			const mid = center(own);
			const sides: Record<string, (d: number) => Point> = {
				top: (d) => ({ x: mid.x, y: own.y - d }),
				end: (d) => ({ x: own.x + own.width + d, y: mid.y }),
				bottom: (d) => ({ x: mid.x, y: own.y + own.height + d }),
				start: (d) => ({ x: own.x - d, y: mid.y })
			};
			for (const [side, out] of Object.entries(sides)) {
				const [pixel, past] = [at(out(3)), at(out(5))];
				const wanted = [r, g, b].map((c, i) => (c * a + past[i] * (255 - a)) / 255);
				const off = Math.max(...pixel.map((c, i) => Math.abs(c - wanted[i])));
				expect(
					off,
					`the ${side} side: ${pixel}, the ring over ${past}: ${wanted}`
				).toBeLessThanOrEqual(8);
			}
		});
	});
});

test('selecting rows and clearing the selection in the Bulk actions example never moves the table, at 1280 and at 390 wide', async ({
	page
}) => {
	await open(page, '/table');
	const region = example(page, 'Bulk actions');
	const table = region.getByRole('table');
	const rows = table.locator('[data-slot="table-body"]').getByRole('checkbox');
	const all = table.locator('[data-slot="table-header"]').getByRole('checkbox');
	const clear = region.getByRole('button', { name: 'Clear selection', exact: true });
	/** The table's top from the example's top, once the bar's cross-fade is done. */
	const top = async () => {
		await waitForAnimations(region);
		return region.evaluate(
			(el) =>
				el.querySelector('table')!.getBoundingClientRect().top - el.getBoundingClientRect().top
		);
	};

	for (const width of [1280, 390]) {
		await page.setViewportSize({ width, height: 844 });
		await table.scrollIntoViewIfNeeded();
		const rest = await top();

		await rows.nth(0).click();
		await expect(rows.nth(0)).toBeChecked();
		expect(await top(), `${width}: one row selected`).toBe(rest);

		await rows.nth(1).click();
		await expect(rows.nth(1)).toBeChecked();
		expect(await top(), `${width}: two rows selected`).toBe(rest);

		await clear.click();
		await expect(rows.nth(0)).not.toBeChecked();
		expect(await top(), `${width}: cleared`).toBe(rest);

		await all.click();
		await expect(rows.nth(0)).toBeChecked();
		expect(await top(), `${width}: all selected`).toBe(rest);

		await all.click();
		await expect(rows.nth(0)).not.toBeChecked();
		expect(await top(), `${width}: all cleared`).toBe(rest);
	}
});

test('while rows are selected in the Bulk actions example, every button in the bar sits on one line and shows whole inside the bar, at 1280 and at 390 wide', async ({
	page
}) => {
	await open(page, '/table');
	const region = example(page, 'Bulk actions');
	const table = region.getByRole('table');
	const rows = table.locator('[data-slot="table-body"]').getByRole('checkbox');
	const all = table.locator('[data-slot="table-header"]').getByRole('checkbox');
	const clear = region.getByRole('button', { name: 'Clear selection', exact: true });

	/** Every button the bar shows, where it sits, and what of the bar shows around it. */
	const shownButtons = async () => {
		await waitForAnimations(region);
		return clear.evaluate(
			(button, section) => {
				const table = section.querySelector('table')!;
				// The bar: the outermost box around the clear control that does not hold the table.
				let bar: Element = button;
				while (bar.parentElement && !bar.parentElement.contains(table)) bar = bar.parentElement;
				const own = bar.getBoundingClientRect();
				const round = (v: number) => Math.round(v * 10) / 10;
				return [...bar.querySelectorAll('button, a[href], [role="button"]')]
					.filter(
						(el) =>
							!el.closest('[inert]') &&
							el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
							el.getBoundingClientRect().width > 0
					)
					.map((el) => {
						// What shows of the bar around the button: the bar's box, the client box of every
						// box between them that clips, and the viewport.
						const shown = { left: Math.max(own.left, 0), right: Math.min(own.right, innerWidth) };
						for (
							let node = el.parentElement;
							node && node !== bar.parentElement;
							node = node.parentElement
						) {
							if (getComputedStyle(node).overflowX === 'visible') continue;
							const r = node.getBoundingClientRect();
							shown.left = Math.max(shown.left, r.left + node.clientLeft);
							shown.right = Math.min(shown.right, r.left + node.clientLeft + node.clientWidth);
						}
						const r = el.getBoundingClientRect();
						// A label cut short: text wider than the box that holds it, or that box past the
						// button's.
						const cut = [el, ...el.querySelectorAll('*')]
							.filter((node) =>
								[...node.childNodes].some(
									(child) => child.nodeType === 3 && child.textContent!.trim()
								)
							)
							.some((node) => {
								const box = node.getBoundingClientRect();
								return (
									node.scrollWidth > node.clientWidth + 1 ||
									box.left < r.left - 0.5 ||
									box.right > r.right + 0.5
								);
							});
						return {
							name: el.getAttribute('aria-label') ?? el.textContent!.trim(),
							top: round(r.top),
							left: round(r.left),
							right: round(r.right),
							shown: { left: round(shown.left), right: round(shown.right) },
							cut
						};
					});
			},
			await region.elementHandle()
		);
	};

	const expectOneWholeLine = async (state: string) => {
		const buttons = await shownButtons();
		expect(buttons.length, `${state}: buttons in the bar`).toBeGreaterThan(1);
		for (const b of buttons) {
			const at = `${b.left} to ${b.right} in ${b.shown.left} to ${b.shown.right}`;
			expect(
				Math.abs(b.top - buttons[0].top),
				`${state}: ${b.name} on the first one's line, top ${b.top}`
			).toBeLessThanOrEqual(0.5);
			expect(b.left, `${state}: ${b.name} starts in view of the bar, ${at}`).toBeGreaterThanOrEqual(
				b.shown.left - 0.5
			);
			expect(b.right, `${state}: ${b.name} ends in view of the bar, ${at}`).toBeLessThanOrEqual(
				b.shown.right + 0.5
			);
			expect(b.cut, `${state}: ${b.name} shows its whole content`).toBe(false);
		}
	};

	for (const width of [1280, 390]) {
		await page.setViewportSize({ width, height: 844 });
		await rows.nth(0).scrollIntoViewIfNeeded();
		await rows.nth(0).click();
		await rows.nth(1).click();
		await expect(rows.nth(1)).toBeChecked();
		await expectOneWholeLine(`${width}, two rows selected`);
		await all.click();
		await expect(rows.last()).toBeChecked();
		await expectOneWholeLine(`${width}, every row selected`);
		await clear.click();
		await expect(rows.nth(0)).not.toBeChecked();
	}
});

test('in forced colors the full-text buttons of the Long values example each sit in their own row and overlap no other', async ({
	page
}) => {
	await openForced(page, '/table');
	const table = example(page, 'Long values').getByRole('table');
	await table.scrollIntoViewIfNeeded();
	const placed = await table.evaluate((el) =>
		[...el.querySelectorAll('button[aria-label^="Full description of"]')].map((button) => {
			const own = button.getBoundingClientRect();
			const row = button.closest('tr')!.getBoundingClientRect();
			return {
				name: button.getAttribute('aria-label'),
				box: { left: own.left, top: own.top, right: own.right, bottom: own.bottom },
				inRow:
					own.top >= row.top - 0.5 &&
					own.bottom <= row.bottom + 0.5 &&
					own.left >= row.left - 0.5 &&
					own.right <= row.right + 0.5
			};
		})
	);
	expect(placed.length, 'buttons in the example').toBeGreaterThan(1);
	for (const { name, inRow } of placed) expect(inRow, `${name} inside its row`).toBe(true);
	for (const [i, a] of placed.entries())
		for (const b of placed.slice(i + 1)) {
			const apart =
				a.box.right <= b.box.left + 0.5 ||
				b.box.right <= a.box.left + 0.5 ||
				a.box.bottom <= b.box.top + 0.5 ||
				b.box.bottom <= a.box.top + 0.5;
			expect(apart, `${a.name} and ${b.name} apart`).toBe(true);
		}
});

test.describe('touch', () => {
	test(
		'a tap on the details button of a stacked row opens its detail under it',
		{ tag: '@touch' },
		async ({ page }) => {
			await open(page, '/table');
			const table = example(page, 'Expanding rows').getByRole('table');
			expect(
				await table.evaluate((el) => getComputedStyle((el as HTMLTableElement).tBodies[0]).display)
			).toBe('block');
			const button = await closedDetailsButton(table);
			await button.scrollIntoViewIfNeeded();

			await button.tap();
			await expect(button).toHaveAttribute('aria-expanded', 'true');
			const detail = button.locator(
				'xpath=ancestor::tr[1]/following-sibling::tr[1][@data-slot="table-detail"]'
			);
			await expect(detail).toBeVisible();
		}
	);
});
