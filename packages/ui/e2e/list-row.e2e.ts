import { expect, test, type Locator, type Page } from '@playwright/test';
import { shownAmount } from './dom.js';
import { openForced } from './forced-colors.js';
import { example, open } from './gallery.js';
import { boxesIn, rect, sameBox, visibleBox, type Box } from './geometry.js';
import { colorAt } from './paint.js';
import { hitAt } from './pointer.js';

const actionsExample = (page: Page) => example(page, 'Actions');
const thumbnailsExample = (page: Page) => example(page, 'Thumbnails');
const keysExample = (page: Page) => example(page, 'List keys');
const listOf = (scope: Locator) => scope.locator('[data-slot="list-row-list"]');
const rowsOf = (scope: Locator) => scope.locator('[data-slot="list-row"]');
const linkOf = (row: Locator) => row.getByRole('link');
const triggerOf = (row: Locator) => row.getByRole('button', { name: /^Actions for / });
const quarterly = (scope: Locator) =>
	rowsOf(scope).filter({ has: scope.page().getByRole('link', { name: /^Quarterly report/ }) });

/** How visible an element in a row is: its opacity times its ancestors' up to the row. */
const shown = (loc: Locator) => shownAmount(loc, { through: '[data-slot="list-row"]' });

const holdsFocus = (loc: Locator) => loc.evaluate((el) => el.contains(document.activeElement));

/** The index of the selected row among `rows`. */
const selectedIndex = (rows: Locator) =>
	rows.evaluateAll((els) => els.findIndex((el) => el.querySelector('[aria-current]') !== null));

/** The URL a link goes to, resolved against the page. */
const target = async (page: Page, link: Locator) =>
	new URL((await link.getAttribute('href')) ?? '', page.url()).href;

const overlap = (a: Box, b: Box) =>
	a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.beforeEach(async ({ page }) => {
	await open(page, '/list-row');
});

test.describe('keyboard outside a list', () => {
	test('Tab goes from a row link to its actions trigger, then to the next row link', async ({
		page
	}) => {
		const scope = actionsExample(page);
		const first = quarterly(scope);
		await expect(linkOf(first).getByRole('button')).toHaveCount(0);

		await linkOf(first).focus();
		await page.keyboard.press('Tab');
		await expect(triggerOf(first)).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(linkOf(rowsOf(scope).nth(1))).toBeFocused();
	});
});

test.describe('keyboard in a list', () => {
	test('Tab enters on the selected row, Down then Tab reaches that row action, the next Tab leaves, and Shift+Tab comes back to the row link', async ({
		page
	}) => {
		const list = listOf(keysExample(page));
		const rows = rowsOf(list);
		const next = rows.nth((await selectedIndex(rows)) + 1);
		// Focus on the list itself, out of the tab order, so the next Tab goes to the first stop
		// inside it.
		await list.evaluate((node: HTMLElement) => {
			node.tabIndex = -1;
			node.focus();
		});

		await page.keyboard.press('Tab');
		await expect(list.locator('[aria-current]')).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(linkOf(next)).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(triggerOf(next)).toBeFocused();
		await page.keyboard.press('Tab');
		expect(await holdsFocus(list), 'the next Tab leaves the list').toBe(false);
		await page.keyboard.press('Shift+Tab');
		await expect(linkOf(next)).toBeFocused();
	});

	test('Home and End reach the ends, Down stays at the end, the disabled row takes focus, and the list prevents the default of each key', async ({
		page
	}) => {
		const list = listOf(keysExample(page));
		const links = list.getByRole('link');
		const disabled = await links.evaluateAll((els) =>
			els.findIndex((el) => el.getAttribute('aria-disabled') === 'true')
		);
		await page.evaluate(() => {
			const seen: boolean[] = [];
			Object.assign(window, { seen });
			addEventListener('keydown', (event) => seen.push(event.defaultPrevented));
		});
		const prevented = () => page.evaluate(() => (window as Window & { seen?: boolean[] }).seen);

		await list.locator('[aria-current]').focus();
		await page.keyboard.press('End');
		await expect(links.last()).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(links.last()).toBeFocused();
		await page.keyboard.press('Home');
		await expect(links.first()).toBeFocused();
		expect(await prevented()).toEqual([true, true, true]);

		await links.nth(disabled - 1).focus();
		await page.keyboard.press('ArrowDown');
		await expect(links.nth(disabled)).toBeFocused();
	});

	test('Enter on a row link follows it', async ({ page }) => {
		const rows = rowsOf(listOf(keysExample(page)));
		const link = linkOf(rows.nth((await selectedIndex(rows)) + 1));
		const url = await target(page, link);
		expect(page.url()).not.toBe(url);

		await link.focus();
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(url);
	});

	test('J and K move to the next and previous row', async ({ page }) => {
		const rows = rowsOf(listOf(keysExample(page)));
		const selected = await selectedIndex(rows);
		await linkOf(rows.nth(selected)).focus();

		await page.keyboard.press('j');
		await expect(linkOf(rows.nth(selected + 1))).toBeFocused();
		await page.keyboard.press('k');
		await expect(linkOf(rows.nth(selected))).toBeFocused();
	});

	test('deleting the focused row from its menu leaves focus on the next row, and on the previous one for the last row', async ({
		page
	}) => {
		const rows = rowsOf(listOf(keysExample(page)));
		const titleOf = (row: Locator) => row.locator('[data-slot="list-row-title"]').innerText();
		/** Opens the row's menu at its last item, Delete, and chooses it. */
		async function remove(row: Locator) {
			await linkOf(row).focus();
			await page.keyboard.press('Tab');
			await page.keyboard.press('ArrowUp');
			await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
			await page.keyboard.press('Enter');
		}

		const after = await titleOf(rows.nth(1));
		await remove(rows.nth(0));
		await expect(linkOf(rows.nth(0))).toBeFocused();
		expect(await titleOf(rows.nth(0))).toBe(after);

		const before = await titleOf(rows.nth((await rows.count()) - 2));
		await remove(rows.last());
		await expect(linkOf(rows.last())).toBeFocused();
		expect(await titleOf(rows.last())).toBe(before);
	});
});

test.describe('pointer', () => {
	test('hovering a row shows its actions trigger, and a click on it opens the menu without navigating', async ({
		page
	}) => {
		const scope = actionsExample(page);
		const row = quarterly(scope);
		const trigger = triggerOf(row);
		await row.scrollIntoViewIfNeeded();
		await page.mouse.move(0, 0);
		await expect.poll(() => shown(trigger)).toBe(0);

		const box = await visibleBox(linkOf(row));
		await page.mouse.move(box.x + 16, box.y + box.height / 2);
		await expect.poll(() => shown(trigger)).toBe(1);
		const url = page.url();
		await trigger.click();
		await expect(page.getByRole('menu')).toBeVisible();
		expect(page.url()).toBe(url);
	});
});

test.describe('thumbnails', () => {
	test('no row, title or thumbnail moves when the pictures arrive after the rows', async ({
		page
	}) => {
		const scope = thumbnailsExample(page);
		const pictures = scope.locator('[data-slot="list-row-thumbnail"] img');
		await expect(pictures).not.toHaveCount(0);
		const urls = await pictures.evaluateAll((imgs: HTMLImageElement[]) =>
			imgs.map((img) => img.src)
		);
		let release = () => {};
		const held = new Promise<void>((resolve) => (release = resolve));
		await page.route(
			(url) => urls.includes(url.href),
			async (route) => {
				await held;
				await route.continue();
			}
		);
		// The load event waits for the held pictures, so nothing here waits for it.
		await page.reload({ waitUntil: 'domcontentloaded' });
		await expect(page.locator('html')).toHaveAttribute('data-hydrated', { timeout: 15_000 });
		await page.waitForFunction(
			() => [...document.fonts].every((font) => font.status !== 'loading'),
			undefined,
			{ polling: 100 }
		);
		/** How many of the pictures have arrived. */
		const arrived = () =>
			pictures.evaluateAll(
				(imgs: HTMLImageElement[]) => imgs.filter((img) => img.naturalWidth > 0).length
			);
		const parts = scope.locator(
			'[data-slot="list-row"], [data-slot="list-row-title"], [data-slot="list-row-thumbnail"]'
		);
		await scope.scrollIntoViewIfNeeded();
		const before = await boxesIn(parts, scope);
		expect(await arrived()).toBe(0);

		release();
		for (const picture of await pictures.all()) await picture.scrollIntoViewIfNeeded();
		await expect.poll(arrived).toBe(urls.length);
		const after = await boxesIn(parts, scope);
		expect(after).toHaveLength(before.length);
		const moved = after.filter((box, i) => !sameBox(box, before[i], 0.1));
		expect(moved).toEqual([]);
	});

	test('in forced colors the line over a picture has the color of the text, on a row at rest and on the selected one', async ({
		page
	}) => {
		await openForced(page, '/list-row');
		const rows = rowsOf(thumbnailsExample(page));
		const rest = rows.filter({ has: page.getByRole('link', { name: /^Checkout test/ }) });
		const selected = rows.filter({ has: page.locator('[aria-current]') });
		await expect
			.poll(() =>
				rest
					.locator('[data-slot="list-row-thumbnail"] img')
					.evaluate((img: HTMLImageElement) => img.naturalWidth)
			)
			.toBeGreaterThan(0);

		for (const [name, row] of [
			['at rest', rest],
			['selected', selected]
		] as const) {
			await row.scrollIntoViewIfNeeded();
			const slot = await rect(row.locator('[data-slot="list-row-thumbnail"]'));
			const text = await row
				.locator('[data-slot="list-row-title"]')
				.evaluate((node) => getComputedStyle(node).color);
			const line = await colorAt(page, { x: slot.x + slot.width / 2, y: slot.y + 0.5 });
			expect(`rgb(${line.join(', ')})`, name).toBe(text);
		}
	});
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('every row shows its actions, the meta keeps clear of the trigger, a tap on the trigger opens the menu and a tap on the row follows it', async ({
		page
	}) => {
		const scope = actionsExample(page);
		const rows = rowsOf(scope);
		for (const row of await rows.all()) {
			expect(await shown(row.locator('[data-slot="list-row-actions"]'))).toBe(1);
		}
		const oneLine = rows
			.filter({ hasNot: page.locator('[data-slot="list-row-description"]') })
			.filter({ has: page.locator('[data-slot="list-row-meta"]') })
			.first();
		for (const row of [quarterly(scope), oneLine]) {
			const meta = row.locator('[data-slot="list-row-meta"]');
			await meta.scrollIntoViewIfNeeded();
			expect(overlap(await rect(meta), await rect(triggerOf(row)))).toBe(false);
			expect(await shown(meta)).toBe(1);
		}

		const row = quarterly(scope);
		const url = page.url();
		await triggerOf(row).tap();
		await expect(page.getByRole('menu')).toBeVisible();
		expect(page.url()).toBe(url);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('menu')).toHaveCount(0);

		const link = linkOf(row);
		const href = await target(page, link);
		const box = await visibleBox(link);
		await page.touchscreen.tap(box.x + 16, box.y + box.height / 2);
		await expect(page).toHaveURL(href);
	});

	test('the point just inside the bottom of a row, above the action of a one-line row after it, belongs to the row above', async ({
		page
	}) => {
		const scope = actionsExample(page);
		const next = rowsOf(scope).filter({ has: page.getByRole('link', { name: /^Team notes/ }) });
		const row = next.locator('xpath=preceding-sibling::*[1]');
		const trigger = triggerOf(next);
		await trigger.scrollIntoViewIfNeeded();
		const r = await rect(row);
		const t = await rect(trigger);
		const p = { x: t.x + t.width / 2, y: r.y + r.height - 0.5 };
		expect(t.y - p.y, 'within the 8px a 44px area would reach').toBeLessThan(8);

		expect(await hitAt(row, p)).toBe(true);
	});
});
