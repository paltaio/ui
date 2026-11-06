import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, waitForStillPage } from './animation.js';
import { scrollTop } from './dom.js';
import { blur, example, open } from './gallery.js';
import { center, line, visibleBox, type Point } from './geometry.js';
import { openForced, probe } from './forced-colors.js';
import { colorAt, contrast } from './paint.js';
import { expectInViewport, inset } from './overlay.js';
import { Finger, mouseThrough } from './pointer.js';

const contextMenu = (page: Page) => page.locator('[data-slot="context-menu-content"]');
/** Every context menu area, a plain one or a host component through `child`. */
const areas = '[data-context-menu-area]';
const table = (page: Page) => example(page, 'Table rows');
const row = (page: Page, host: string) => table(page).getByRole('row').filter({ hasText: host });
/** The host's name in its row, a spot of the row that does nothing on a press. */
const hostName = (page: Page, host: string) =>
	row(page, host).getByText(host, { exact: true }).first();
const rowButton = (page: Page, host: string) =>
	row(page, host).getByRole('button', { name: `Actions for ${host}`, exact: true });
const transcript = (page: Page) => example(page, 'Transcript');
/** An area inside another area: a message in the transcript. */
const message = (page: Page) => transcript(page).locator(`${areas} ${areas}`).first();

const round = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });

/** The middle of the element's box, in whole pixels, once it is scrolled into view. */
async function middleOf(locator: Locator) {
	await locator.scrollIntoViewIfNeeded();
	return round(center(await visibleBox(locator)));
}

async function rightClick(page: Page, p: Point) {
	await page.mouse.click(p.x, p.y, { button: 'right' });
}

/**
 * Fails unless the menu, once still, has the corner its side and alignment name 2px from `p` on
 * both axes, and lies 8px inside the viewport. Returns that side and alignment.
 */
async function expectCornerAt(menu: Locator, p: Point) {
	const page = menu.page();
	await waitForStillPage(page);
	const m = await visibleBox(menu);
	const side = await menu.getAttribute('data-side');
	const align = await menu.getAttribute('data-align');
	expect(['top', 'bottom']).toContain(side);
	expect(['start', 'end']).toContain(align);
	const dy = side === 'top' ? p.y - (m.y + m.height) : m.y - p.y;
	const dx = align === 'end' ? p.x - (m.x + m.width) : m.x - p.x;
	expect(dx, `horizontal distance from the point, ${align} aligned`).toBeCloseTo(2, 0);
	expect(dy, `vertical distance from the point, on the ${side}`).toBeCloseTo(2, 0);
	await expectInViewport(page, m, 8);
	return { side, align };
}

/**
 * Records whether each `contextmenu` that reaches the window was prevented. The listener is the
 * last one the event meets.
 */
const recordContextMenus = (page: Page) =>
	page.evaluate(() => {
		const seen: boolean[] = [];
		(window as Window & { contextMenus?: boolean[] }).contextMenus = seen;
		addEventListener('contextmenu', (event) => seen.push(event.defaultPrevented));
	});

const contextMenus = (page: Page) =>
	page.evaluate(() => (window as Window & { contextMenus?: boolean[] }).contextMenus ?? []);

test.beforeEach(async ({ page }) => {
	await open(page, '/context-menu');
});

test.describe('pointer', () => {
	test('near the bottom right of the viewport the menu opens above and before the point, 8px inside', async ({
		page
	}) => {
		await page.setViewportSize({ width: 520, height: 720 });
		const last = table(page).getByRole('row').last();
		const b = await visibleBox(last);
		await page.setViewportSize({ width: 520, height: Math.round(b.y + b.height + 12) });
		const r = await visibleBox(last);
		const p = round({ x: Math.min(r.x + r.width, 520) - 12, y: r.y + r.height / 2 });
		expect(
			await last.evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), p),
			'the point is on the row'
		).toBe(true);

		await rightClick(page, p);
		const menu = contextMenu(page);
		await expect(menu).toBeVisible();
		expect(await expectCornerAt(menu, p)).toEqual({ side: 'top', align: 'end' });
	});

	test('Escape returns focus to the row button focused before the right press, also after a second right-click moved the menu', async ({
		page
	}) => {
		const button = rowButton(page, 'web-01');
		await button.focus();
		await rightClick(page, await middleOf(hostName(page, 'web-01')));
		const menu = contextMenu(page);
		await expect(menu).toBeFocused();

		await rightClick(page, await middleOf(row(page, 'web-01')));
		await expect(menu).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(menu).toHaveCount(0);
		await expect(button).toBeFocused();
	});

	test('with finalFocus, Escape focuses the element it returns', async ({ page }) => {
		await rightClick(page, await middleOf(message(page)));
		const menu = page.getByRole('menu', { name: 'Message actions' });
		await expect(menu).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(menu).toHaveCount(0);
		await expect(transcript(page).getByRole('textbox', { name: 'Reply' })).toBeFocused();
	});

	test('Tab closes the menu and focuses the tab stop after the row button focused before the right press', async ({
		page
	}) => {
		const button = rowButton(page, 'web-01');
		await button.focus();
		await page.keyboard.press('Tab');
		const moved = await page.evaluate(() => {
			const next = document.activeElement;
			if (!next || next === document.body) return false;
			next.setAttribute('data-e2e-next', '');
			return true;
		});
		expect(moved, 'Tab moves on from the row button').toBe(true);

		await button.focus();
		await rightClick(page, await middleOf(hostName(page, 'web-01')));
		const menu = contextMenu(page);
		await expect(menu).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(menu).toHaveCount(0);
		await expect(page.locator('[data-e2e-next]')).toBeFocused();
	});

	test('a right press dragged onto an item and released there chooses it', async ({ page }) => {
		const p = await middleOf(hostName(page, 'web-02'));
		await page.mouse.move(p.x, p.y);
		await page.mouse.down({ button: 'right' });
		const menu = contextMenu(page);
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		const archive = await middleOf(menu.getByRole('menuitem', { name: 'Archive', exact: true }));
		await mouseThrough(page, line(p, archive, 8));
		await page.mouse.up({ button: 'right' });

		await expect(menu).toHaveCount(0);
		await expect(row(page, 'web-02')).toContainText('Archived');
	});

	test('a right-click on a row opens its menu at the point with focus on it, and a second right-click moves it to the new point', async ({
		page
	}) => {
		const first = await middleOf(hostName(page, 'web-01'));
		await rightClick(page, first);
		const menu = contextMenu(page);
		await expect(menu).toBeFocused();
		expect(await expectCornerAt(menu, first)).toEqual({ side: 'bottom', align: 'start' });

		const r = await visibleBox(row(page, 'web-01'));
		const second = round({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
		expect(Math.abs(second.x - first.x), 'the points are apart').toBeGreaterThan(40);
		await rightClick(page, second);
		await expect(menu).toHaveCount(1);
		await expect(menu).toHaveAttribute('data-state', 'open');
		await expectCornerAt(menu, second);
	});

	test('at 390px wide, a submenu with no room on either side stays 8px inside the viewport', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		const file = example(page, 'File list')
			.getByRole('listitem')
			.filter({ hasText: 'release.yml' });
		await file.scrollIntoViewIfNeeded();
		const r = await visibleBox(file);
		const p = round({ x: 106, y: r.y + r.height / 2 });
		expect(
			await file.evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), p),
			'the point is on the row'
		).toBe(true);

		await rightClick(page, p);
		const menu = page.getByRole('menu', { name: 'Actions for release.yml' });
		await expect(menu).toBeFocused();
		await menu.getByRole('menuitem', { name: 'Move to', exact: true }).click();
		const sub = page.locator('[data-slot="dropdown-menu-sub-content"]');
		await expect(sub).toBeVisible();
		await waitForStillPage(page);
		await expectInViewport(page, await visibleBox(sub), 8);
	});

	test('a right-click on the trigger of an open row menu closes that menu and opens the context menu', async ({
		page
	}) => {
		const button = rowButton(page, 'web-01');
		await button.click();
		const dropdown = page.locator('[data-slot="dropdown-menu-content"]');
		await expect(dropdown).toHaveAttribute('data-state', 'open');

		await rightClick(page, await middleOf(button));
		const menu = contextMenu(page);
		await expect(menu).toHaveAttribute('data-state', 'open');
		await expect(page.locator('[role="menu"][data-state="open"]')).toHaveCount(1);
	});

	test('a left press outside closes the menu, and so does a left press on its row', async ({
		page
	}) => {
		const p = await middleOf(hostName(page, 'web-01'));
		const menu = contextMenu(page);
		await rightClick(page, p);
		await expect(menu).toBeVisible();
		await blur(page);
		await expect(menu).toHaveCount(0);

		await rightClick(page, p);
		await expect(menu).toBeVisible();
		await page.mouse.click(p.x, p.y);
		await expect(menu).toHaveCount(0);
	});

	test('the page does not scroll while the menu is open', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const scroller = inset(page);
		const name = hostName(page, 'web-01');
		await name.scrollIntoViewIfNeeded();
		const box = await visibleBox(scroller);
		const aside = round({ x: box.x + 12, y: box.y + box.height / 2 });
		await page.mouse.move(aside.x, aside.y);
		const top = await scrollTop(scroller);
		await page.mouse.wheel(0, 120);
		await expect.poll(() => scrollTop(scroller), 'the page scrolls while closed').not.toBe(top);

		await name.scrollIntoViewIfNeeded();
		await rightClick(page, await middleOf(name));
		const menu = contextMenu(page);
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		const opened = await scrollTop(scroller);
		const pageTop = await page.evaluate(() => scrollY);

		for (const p of [aside, await middleOf(menu)]) {
			await page.mouse.move(p.x, p.y);
			await page.mouse.wheel(0, 300);
			await page.mouse.wheel(0, -100);
		}
		await frames(page, 30);
		expect(await scrollTop(scroller)).toBe(opened);
		expect(await page.evaluate(() => scrollY)).toBe(pageTop);
		await expect(menu).toBeVisible();
	});

	test('a disabled area and a text field in an area keep the browser menu', async ({ page }) => {
		await recordContextMenus(page);
		const disabled = example(page, 'Disabled area').locator(areas);
		await rightClick(page, await middleOf(disabled));
		await expect.poll(() => contextMenus(page), 'disabled area').toEqual([false]);
		await page.keyboard.press('Escape');

		const reply = transcript(page).getByRole('textbox', { name: 'Reply' });
		await rightClick(page, await middleOf(reply));
		await expect.poll(() => contextMenus(page), 'text field').toEqual([false, false]);
		await page.keyboard.press('Escape');
		await frames(page, 2);
		await expect(contextMenu(page)).toHaveCount(0);
	});
});

test.describe('keyboard', () => {
	test('Shift+F10 on a focused row button opens the menu below it with the first item focused', async ({
		page,
		browserName
	}) => {
		test.skip(
			browserName !== 'chromium',
			'Firefox and WebKit under Playwright send no contextmenu for Shift+F10'
		);
		const button = rowButton(page, 'web-01');
		await button.focus();
		await expect(button).toBeInViewport();
		await page.keyboard.press('Shift+F10');
		const menu = contextMenu(page);
		await expect(menu.getByRole('menuitem').first()).toBeFocused();
		await waitForStillPage(page);

		const t = await visibleBox(button);
		const m = await visibleBox(menu);
		await expect(menu).toHaveAttribute('data-side', 'bottom');
		const gap = m.y - (t.y + t.height);
		expect(gap, 'distance below the button').toBeGreaterThanOrEqual(-0.5);
		expect(gap, 'distance below the button').toBeLessThanOrEqual(4.5);
		const align = await menu.getAttribute('data-align');
		const edge = align === 'end' ? m.x + m.width - (t.x + t.width) : m.x - t.x;
		expect(Math.abs(edge), `${align} edge on the button's`).toBeLessThanOrEqual(2);
	});
});

test.describe('in a dialog', () => {
	test('a press on the backdrop closes only the menu', async ({ page }) => {
		await page.getByRole('button', { name: 'Open host details', exact: true }).click();
		const dialog = page.getByRole('dialog', { name: 'Host details' });
		await expect(dialog).toBeVisible();
		await waitForStillPage(page);
		const area = dialog.locator(areas).first();
		const menu = contextMenu(page);

		await rightClick(page, await middleOf(area));
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		const d = await visibleBox(dialog);
		await page.mouse.click(Math.round(d.x / 2), Math.round(d.y + d.height / 2));
		await expect(menu).toHaveCount(0);
		await waitForStillPage(page);
		await expect(dialog).toBeVisible();
	});
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('a long press on a row button opens the menu at the finger, and the click after the release is stopped', async ({
		page
	}) => {
		const button = rowButton(page, 'web-01');
		await button.scrollIntoViewIfNeeded();
		const p = await middleOf(button);
		await button.evaluate((el) => el.setAttribute('data-e2e-held', ''));
		await page.evaluate(() => {
			addEventListener(
				'click',
				(event) => ((window as Window & { tapped?: MouseEvent }).tapped = event),
				{ capture: true, once: true }
			);
		});
		const finger = await Finger.on(page);
		await finger.down(p);
		const menu = contextMenu(page);
		await expect(menu).toBeVisible();
		await expectCornerAt(menu, p);

		await finger.up();
		await expect
			.poll(() =>
				page.evaluate(() => {
					const event = (window as Window & { tapped?: MouseEvent }).tapped;
					if (!event) return null;
					const target = event.target instanceof Element ? event.target : null;
					return {
						prevented: event.defaultPrevented,
						onButton: !!target?.closest('[data-e2e-held]')
					};
				})
			)
			.toEqual({ prevented: true, onButton: true });
		await frames(page, 2);
		await expect(menu).toBeVisible();
		await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0);
	});
});

test.describe('forced colors', () => {
	test('the open area of a table row has a 1px Highlight outline inside its box, in HighlightText on a selected row', async ({
		page
	}) => {
		await openForced(page, '/context-menu');
		const system = async (color: string) =>
			(await probe(page, `forced-color-adjust: none; color: ${color}`)).color;
		const outline = (area: Locator) =>
			area.evaluate((el) => {
				const style = getComputedStyle(el);
				return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor];
			});
		const selected = table(page).locator('[aria-selected="true"]').first();
		const cases: [string, Locator, string][] = [
			['table row', row(page, 'web-01'), await system('Highlight')],
			['selected table row', selected, await system('HighlightText')]
		];

		for (const [name, area, color] of cases) {
			await rightClick(page, await middleOf(area));
			await expect(contextMenu(page), name).toBeFocused();
			await expect(area, name).toHaveAttribute('data-state', 'open');
			expect(await outline(area), name).toEqual(['solid', '1px', '-1px', color]);
			await page.keyboard.press('Escape');
			await expect(contextMenu(page)).toHaveCount(0);
		}
	});

	test('a selected table row and a selected list row, as the open target, show an edge at 3:1 to their fill', async ({
		page
	}) => {
		await openForced(page, '/context-menu');
		const cases: [string, Locator][] = [
			['table row', table(page).locator('[aria-selected="true"]').first()],
			['list row', example(page, 'List rows').locator('[data-selected]').first()]
		];

		for (const [name, area] of cases) {
			await area.scrollIntoViewIfNeeded();
			const r = await visibleBox(area);
			// Pressed near the end, so the menu opens clear of the top edge where it is read.
			await rightClick(page, round({ x: r.x + r.width * 0.85, y: r.y + r.height / 2 }));
			await expect(contextMenu(page), name).toBeFocused();
			await waitForStillPage(page);
			const x = r.x + r.width * 0.4;
			const fill = await colorAt(page, { x, y: r.y + 5 });
			// The 1px edge lies on the first pixel row inside the box, or across two when it is
			// fractional.
			let edge = 1;
			for (let dy = 0; dy < 3; dy++)
				edge = Math.max(edge, contrast(await colorAt(page, { x, y: Math.floor(r.y) + dy }), fill));
			expect(edge, name).toBeGreaterThanOrEqual(3);
			await page.keyboard.press('Escape');
			await expect(contextMenu(page)).toHaveCount(0);
		}
	});

	test('the header line drops out above a first-row target', async ({ page }) => {
		await openForced(page, '/context-menu');
		const head = table(page).getByRole('columnheader').nth(1);
		const droppedOut = () =>
			head.evaluate((el) => {
				const style = getComputedStyle(el);
				return style.borderBottomWidth === '0px' || style.borderBottomColor === 'rgba(0, 0, 0, 0)';
			});
		expect(await droppedOut(), 'drawn while closed').toBe(false);

		await rightClick(page, await middleOf(hostName(page, 'web-01')));
		await expect(contextMenu(page)).toBeFocused();
		await expect(row(page, 'web-01')).toHaveAttribute('data-state', 'open');
		expect(await droppedOut(), 'gone while web-01 is the target').toBe(true);
	});
});
