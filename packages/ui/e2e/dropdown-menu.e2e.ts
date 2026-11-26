import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import { scrollTop } from './dom.js';
import { openForced, probe } from './forced-colors.js';
import { example, open } from './gallery.js';
import { center, line, rect, visibleBox, type Box } from './geometry.js';
import {
	attachedWhileScrolling,
	bringNear,
	expectAttached,
	expectInViewport,
	expectPlaced,
	expectStill,
	inset,
	sideWithRoom
} from './overlay.js';
import { hitAt, mouseThrough } from './pointer.js';
import { pixels } from './tokens.js';

/** Page buttons are found while a dialog makes the page inert. */
const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true, includeHidden: true });

const menuOf = (page: Page, name: string) => page.getByRole('menu', { name });
const item = (menu: Locator, name: string) => menu.getByRole('menuitem', { name, exact: true });
const subContent = (page: Page) => page.locator('[data-slot="dropdown-menu-sub-content"]');
const row = (page: Page, host: string) =>
	page
		.getByRole('list', { name: 'Hosts', includeHidden: true })
		.first()
		.getByRole('listitem', { includeHidden: true })
		.filter({ hasText: host });

async function openByKey(page: Page, trigger: string, key = 'Enter') {
	await button(page, trigger).focus();
	// WebKit scrolls a focused element into view on a timer. A key that opens the menu before then
	// moves focus into it, so the page never scrolls and the trigger and its menu stay out of view.
	await expect(button(page, trigger)).toBeInViewport();
	await page.keyboard.press(key);
	const menu = menuOf(page, trigger);
	await expect(menu).toBeVisible();
	return menu;
}

async function openByClick(page: Page, trigger: string, name = trigger) {
	await button(page, trigger).click();
	const menu = menuOf(page, name);
	await expect(menu).toBeVisible();
	return menu;
}

const inside = (p: { x: number; y: number }, box: Box) =>
	p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height;

test.beforeEach(async ({ page }) => {
	await open(page, '/dropdown-menu');
});

test.describe('keyboard', () => {
	test('PageDown and PageUp go to the last and first items', async ({ page }) => {
		const menu = await openByKey(page, 'Actions for web-01');
		const steps: [string, string][] = [
			['PageDown', 'Delete...'],
			['PageUp', 'Unpin']
		];
		for (const [key, name] of steps) {
			await page.keyboard.press(key);
			await expect(item(menu, name), key).toBeFocused();
		}
	});
});

test.describe('pointer', () => {
	test('the page keeps scrolling while it is open, and the menu follows its trigger', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 500 });
		const trigger = button(page, 'Columns');
		await bringNear(page, trigger, 'top', 120);
		const menu = await openByClick(page, 'Columns');
		await waitForStillPage(page);
		const scroller = inset(page);
		const top = await scrollTop(scroller);
		await page.mouse.move(1200, 450);
		await page.mouse.wheel(0, 60);
		await expect.poll(() => scrollTop(scroller)).not.toBe(top);
		await expect(menu).toBeVisible();
		await expect
			.poll(
				async () =>
					(await visibleBox(menu)).y -
					((await visibleBox(trigger)).y + (await visibleBox(trigger)).height)
			)
			.toBeCloseTo(4, 0);
	});
});

test.describe('items', () => {
	test('Delete... confirms in an alert dialog, then focus moves to the next row', async ({
		page
	}) => {
		const menu = await openByClick(page, 'Actions for web-02');
		await item(menu, 'Delete...').click();
		const dialog = page.getByRole('alertdialog', { name: 'Delete web-02?' });
		await expect(dialog).toBeVisible();
		await expect(dialog.getByRole('button', { name: 'Keep host' })).toBeFocused();
		await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
		await expect(dialog).toHaveCount(0);
		await expect(row(page, 'web-02')).toHaveCount(0);
		await expect(button(page, 'Actions for db-01')).toBeFocused();
	});
});

test.describe('forced colors', () => {
	test('a focused danger item is Highlight with HighlightText', async ({ page }) => {
		await openForced(page, '/dropdown-menu');
		const menu = await openByKey(page, 'Actions for web-01');
		await page.keyboard.press('End');
		const remove = item(menu, 'Delete...');
		await expect(remove).toBeFocused();
		const painted = await remove.evaluate((el) => {
			const { backgroundColor, color } = getComputedStyle(el);
			return { backgroundColor, color };
		});
		expect(painted).toEqual(
			await probe(
				page,
				'forced-color-adjust: none; background-color: Highlight; color: HighlightText'
			)
		);
	});

	test('the menu and its submenu each have a CanvasText edge', async ({ page }) => {
		await openForced(page, '/dropdown-menu');
		const menu = await openByKey(page, 'Actions for web-01');
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
		await expect(item(menu, 'Move to group')).toBeFocused();
		await page.keyboard.press('ArrowRight');
		const sub = subContent(page);
		await expect(sub).toBeVisible();
		await waitForStillPage(page);

		const { color: canvasText } = await probe(page, 'color: CanvasText');
		// A border on every side or an outline counts as the edge.
		const edge = (panel: Locator) =>
			panel.evaluate((el) => {
				const s = getComputedStyle(el);
				const sides = ['top', 'right', 'bottom', 'left'] as const;
				const drawn = (width: string, style: string) => parseFloat(width) >= 1 && style !== 'none';
				const border = sides.every((side) =>
					drawn(
						s.getPropertyValue(`border-${side}-width`),
						s.getPropertyValue(`border-${side}-style`)
					)
				);
				if (border) {
					return sides.map((side) => s.getPropertyValue(`border-${side}-color`));
				}
				if (drawn(s.outlineWidth, s.outlineStyle)) return [s.outlineColor];
				return [];
			});
		for (const [name, panel] of [
			['menu', menu],
			['submenu', sub]
		] as const) {
			const colors = await edge(panel);
			expect(colors.length, `${name} has an edge`).toBeGreaterThan(0);
			for (const color of colors) expect(color, `${name} edge color`).toBe(canvasText);
		}
	});
});

test.describe('submenu', () => {
	async function openOnMove(page: Page) {
		const menu = await openByKey(page, 'Actions for web-01');
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
		const sub = item(menu, 'Move to group');
		await expect(sub).toBeFocused();
		await expect(sub).toHaveAttribute('aria-haspopup', 'menu');
		await expect(sub).toHaveAttribute('aria-expanded', 'false');
		return { menu, sub };
	}

	test('it sits at the inline end of its trigger, 6px away, with its first item level with it', async ({
		page
	}) => {
		const { sub } = await openOnMove(page);
		await page.keyboard.press('ArrowRight');
		const content = subContent(page);
		await expect(content).toBeVisible();
		await waitForStillPage(page);
		const t = await visibleBox(sub);
		const c = await visibleBox(content);
		expect(c.x - (t.x + t.width)).toBeCloseTo(6, 0);
		const first = await visibleBox(content.getByRole('menuitemradio', { name: 'storefront' }));
		expect(first.y).toBeCloseTo(t.y, 0);
		await expectInViewport(page, c, 8);
		await expect(content).toHaveAttribute('data-side', 'right');
	});

	test('moving toward the open submenu across other items keeps it open', async ({ page }) => {
		const menu = await openByClick(page, 'Actions for web-01');
		const trigger = item(menu, 'Move to group');
		await trigger.hover();
		const content = subContent(page);
		await expect(content).toBeVisible();
		await waitForStillPage(page);
		const t = await visibleBox(trigger);
		const target = center(
			await visibleBox(content.getByRole('menuitemradio', { name: 'edge-cache' }))
		);
		const path = line({ x: t.x + 8, y: t.y + t.height / 2 }, target, 24);
		const remove = item(menu, 'Delete...');
		const removeBox = await visibleBox(remove);
		const archiveBox = await visibleBox(item(menu, 'Archive'));
		expect(
			path.some((p) => inside(p, removeBox) || inside(p, archiveBox)),
			'the path crosses another item'
		).toBe(true);
		await page.mouse.move(t.x + 8, t.y + t.height / 2);
		for (const p of path) {
			await mouseThrough(page, [p]);
			await expect(content).toBeVisible();
			await expect(remove).not.toBeFocused();
		}
		await expect(content.getByRole('menuitemradio', { name: 'edge-cache' })).toBeFocused();
	});
});

test.describe('while the page scrolls', () => {
	test(
		'the open menu stays on its trigger in every frame',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = button(page, 'Actions for web-01');
			await bringNear(page, trigger, 'top', 150);
			const menu = await openByKey(page, 'Actions for web-01');
			await waitForStillPage(page);
			expectAttached(await attachedWhileScrolling(menu, trigger));
			await expect(menu).toBeVisible();
		}
	);

	test('an open submenu stays on its item in every frame', { tag: '@motion' }, async ({ page }) => {
		await bringNear(page, button(page, 'Actions for web-01'), 'top', 150);
		const menu = await openByKey(page, 'Actions for web-01');
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
		const sub = item(menu, 'Move to group');
		await expect(sub).toBeFocused();
		await page.keyboard.press('ArrowRight');
		const content = subContent(page);
		await expect(content).toBeVisible();
		await waitForStillPage(page);
		expectAttached(await attachedWhileScrolling(content, sub));
		await expect(content).toBeVisible();
	});
});

test.describe('placement', () => {
	test(
		'a row menu opens on its side 4px away, aligned to the trigger end, within its width limits',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = button(page, 'Actions for web-01');
			const menu = await openByClick(page, 'Actions for web-01');
			await waitForStillPage(page);
			const t = await visibleBox(trigger);
			const m = await visibleBox(menu);
			const side = await sideWithRoom(page, t, m, 'bottom', 4);
			expect(await menu.getAttribute('data-side')).toBe(side);
			expectPlaced(m, t, side, 4, 'end');
			await expectInViewport(page, m, 8);
			expect(m.width).toBeGreaterThanOrEqual(Math.max(160, t.width) - 0.5);
			expect(m.width).toBeLessThanOrEqual(336.5);
			await expectStill(menu);
		}
	);

	test(
		'opening it leaves the page in place, and at rest it stays still',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = button(page, 'Columns');
			const before = await visibleBox(trigger);
			const menu = await openByClick(page, 'Columns');
			await waitForStillPage(page);
			await expectStill(menu);
			expect(await visibleBox(trigger)).toEqual(before);
		}
	);
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('a tap opens the menu and a tap on an item chooses it', async ({ page }) => {
		await button(page, 'Actions for web-02').tap();
		const menu = menuOf(page, 'Actions for web-02');
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		await item(menu, 'Archive').tap();
		await expect(menu).toHaveCount(0);
		await expect(row(page, 'web-02')).toContainText('Archived');
	});

	test('items are a full row tall', async ({ page }) => {
		await button(page, 'Actions for web-02').tap();
		const menu = menuOf(page, 'Actions for web-02');
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		const height = await pixels(page, '--palta-row-h');
		for (const name of ['Pin', 'Rename...', 'Archive', 'Move to group', 'Delete...'])
			expect((await visibleBox(item(menu, name))).height, name).toBeCloseTo(height, 0);
	});

	test("in a sidebar, the point 1px inside the bottom of a row, above the next row's action, is the row's", async ({
		page
	}) => {
		const rows = example(page, 'Sidebar row action').locator('[data-slot="sidebar-item"]');
		const first = rows.nth(0);
		const action = rows.nth(1).getByRole('button', { name: 'More for web-02', exact: true });
		await first.scrollIntoViewIfNeeded();
		const row = await rect(first);
		const p = { x: center(await rect(action)).x, y: row.y + row.height - 1 };

		expect(await hitAt(first, p), 'the first row').toBe(true);
		expect(await hitAt(action, p), "the next row's action").toBe(false);
	});
});
