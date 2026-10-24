import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForStillPage } from './animation.js';
import { example, open } from './gallery.js';
import { visibleBox } from './geometry.js';

const more = (scope: Page | Locator, count: number | RegExp) =>
	scope.getByRole('button', {
		name: typeof count === 'number' ? `Show ${count} more` : count,
		exact: typeof count === 'number'
	});

/** The trail of the seven-item example in the 320px column, the one showing its narrow trigger. */
const narrowTrail = (page: Page) =>
	example(page, 'Narrow')
		.getByRole('navigation')
		.filter({ has: more(page, 5) })
		.first();

/** Marks the document, so a later check can tell a client-side navigation from a reload. */
const mark = (page: Page) =>
	page.evaluate(() => {
		(window as Window & { kept?: boolean }).kept = true;
	});
const kept = (page: Page) =>
	page.evaluate(() => (window as Window & { kept?: boolean }).kept === true);

/** The URL a link goes to, resolved against the page. */
const target = async (page: Page, link: Locator) =>
	new URL((await link.getAttribute('href')) ?? '', page.url()).href;

test.beforeEach(async ({ page }) => {
	await open(page, '/breadcrumb');
});

test.describe('keyboard', () => {
	test('in narrow mode Tab reaches the narrow trigger, then the parent, then leaves the trail', async ({
		page
	}) => {
		const nav = narrowTrail(page);
		await expect(nav).toBeVisible();
		const parent = nav.getByRole('link');
		await expect(parent).toHaveCount(1);
		const parentName = (await parent.getAttribute('aria-label')) ?? (await parent.innerText());

		// Focus on the nav itself, out of the tab order, so the next Tab goes to the first stop
		// inside it.
		await nav.evaluate((node: HTMLElement) => {
			node.tabIndex = -1;
			node.focus();
		});
		const reached: (string | null)[] = [];
		for (let i = 0; i < 3; i++) {
			await page.keyboard.press('Tab');
			reached.push(
				await nav.evaluate((node) => {
					const focused = document.activeElement as HTMLElement | null;
					if (!focused || !node.contains(focused)) return null;
					if (focused.closest('[data-narrow="hide"]')) return 'hidden item';
					if (focused.closest('[aria-current]')) return 'current item';
					const name = focused.getAttribute('aria-label') ?? focused.innerText;
					return `${focused.tagName.toLowerCase()} ${name.trim()}`;
				})
			);
		}
		expect(reached).toEqual(['button Show 5 more', `a ${parentName.trim()}`, null]);
	});

	test('Enter on the count trigger, ArrowDown to a link item and Enter navigate on the client', async ({
		page
	}) => {
		const trigger = more(example(page, 'Long trail'), 4);
		await mark(page);
		await trigger.focus();
		// WebKit scrolls a focused element into view on a timer; a key before then opens the menu
		// out of view.
		await expect(trigger).toBeInViewport();
		await page.keyboard.press('Enter');
		const menu = page.getByRole('menu', { name: 'Show 4 more' });
		await expect(menu).toBeVisible();
		await page.keyboard.press('ArrowDown');
		const item = menu.locator(':focus');
		await expect(item).toHaveRole('menuitem');
		const url = await target(page, item);
		expect(url).toMatch(/\/breadcrumb\?at=[\w-]+$/);

		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(url);
		expect(await kept(page), 'the document did not reload').toBe(true);
	});
});

test.describe('pointer', () => {
	test('a click on an inline button item, then on a button item in the count menu, reports each and returns focus to the trigger', async ({
		page
	}) => {
		const scope = example(page, 'Buttons');
		const output = scope.locator('output');
		const inline = scope.locator('[data-slot="breadcrumb-button"]').first();
		const label = (await inline.innerText()).trim();
		await inline.click();
		await expect(output).toContainText(label);

		const trigger = more(scope, /^Show \d+ more$/);
		await trigger.click();
		const menu = page.getByRole('menu');
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		const item = menu.getByRole('menuitem').first();
		const chosen = (await item.innerText()).trim();
		expect(chosen).not.toBe(label);
		await item.click();
		await expect(menu).toHaveCount(0);
		await expect(output).toContainText(chosen);
		await expect(trigger).toBeFocused();
	});
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('a tap just above a crumb, inside its hit area, follows the link', async ({ page }) => {
		const link = example(page, 'Project and session').getByRole('link').first();
		await link.scrollIntoViewIfNeeded();
		const url = await target(page, link);
		const box = await visibleBox(link);
		await page.touchscreen.tap(box.x + box.width / 2, box.y - 7);
		await expect(page).toHaveURL(url);
	});

	test('a tap on the narrow trigger opens its menu and a tap on an item follows it', async ({
		page
	}) => {
		const trigger = more(narrowTrail(page), 5);
		await trigger.tap();
		const menu = page.getByRole('menu', { name: 'Show 5 more' });
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		const item = menu.getByRole('menuitem').first();
		const url = await target(page, item);
		await item.tap();
		await expect(page).toHaveURL(url);
	});
});
