import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass, running, stretchDurations, waitForStillPage } from './animation.js';
import { scrollTop } from './dom.js';
import { open } from './gallery.js';
import { center, line, visibleBox, type Box } from './geometry.js';
import { expectFadeOut, expectTurnaround, press, record, shown } from './motion.js';
import {
	attachedWhileScrolling,
	bringNear,
	expectAttached,
	expectInViewport,
	expectPlaced,
	expectPressThrough,
	expectStill,
	inset,
	sideWithRoom,
	spin
} from './overlay.js';
import { mouseThrough } from './pointer.js';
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
	test('Enter opens the menu on its first item; the trigger names the menu and points at it', async ({
		page
	}) => {
		const trigger = button(page, 'Actions for web-01');
		await expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		const menu = await openByKey(page, 'Actions for web-01');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(trigger).toHaveAttribute('aria-controls', (await menu.getAttribute('id')) ?? '');
		await expect(item(menu, 'Unpin')).toBeFocused();
	});

	test('Space and ArrowDown open it on the first item, ArrowUp on the last', async ({ page }) => {
		for (const [key, first] of [
			[' ', 'Unpin'],
			['ArrowDown', 'Unpin'],
			['ArrowUp', 'Delete...']
		]) {
			const menu = await openByKey(page, 'Actions for web-01', key);
			await expect(item(menu, first), key).toBeFocused();
			await page.keyboard.press('Escape');
			await expect(menu).toHaveCount(0);
			await expect(button(page, 'Actions for web-01')).toBeFocused();
		}
	});

	test('arrow keys move through the items and wrap; Home, End, PageUp and PageDown go to the ends', async ({
		page
	}) => {
		const menu = await openByKey(page, 'Actions for web-01');
		const steps: [string, string][] = [
			['ArrowDown', 'Rename...'],
			['ArrowDown', 'Archive'],
			['ArrowDown', 'Move to group'],
			['ArrowDown', 'Delete...'],
			['ArrowDown', 'Unpin'],
			['ArrowUp', 'Delete...'],
			['Home', 'Unpin'],
			['End', 'Delete...'],
			['PageUp', 'Unpin'],
			['PageDown', 'Delete...']
		];
		for (const [key, name] of steps) {
			await page.keyboard.press(key);
			await expect(item(menu, name), key).toBeFocused();
		}
	});

	test('a disabled item is shown but skipped by focus and never chosen', async ({ page }) => {
		const menu = await openByKey(page, 'Deployment');
		const rollBack = item(menu, 'Roll back');
		await expect(rollBack).toBeVisible();
		await expect(rollBack).toHaveAttribute('aria-disabled', 'true');
		await expect(item(menu, 'Open logs')).toBeFocused();
		await page.keyboard.press('End');
		await expect(item(menu, 'Copy deployment ID')).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(item(menu, 'Open logs')).toBeFocused();
		await page.keyboard.press('ArrowUp');
		await expect(item(menu, 'Copy deployment ID')).toBeFocused();

		await rollBack.click({ force: true });
		await frames(page, 3);
		await expect(menu).toBeVisible();
	});

	test('typing moves to the next item that starts with the letters', async ({ page }) => {
		const menu = await openByKey(page, 'Actions for web-02');
		await expect(menu.getByRole('menuitem').first()).toBeFocused();
		await page.keyboard.press('a');
		await expect(item(menu, 'Archive')).toBeFocused();
		await pass(page, 600);
		await page.keyboard.press('d');
		await expect(item(menu, 'Delete...')).toBeFocused();
		await pass(page, 600);
		await page.keyboard.press('r');
		await expect(item(menu, 'Rename...')).toBeFocused();
		await page.keyboard.press('Escape');

		const deployment = await openByKey(page, 'Deployment');
		await page.keyboard.press('r');
		await expect(item(deployment, 'Redeploy')).toBeFocused();
	});

	test('typed letters add up for half a second', async ({ page }) => {
		await button(page, 'Host settings').click();
		const dialog = page.getByRole('dialog', { name: 'web-01 settings' });
		await expect(dialog).toBeVisible();
		const trigger = dialog.getByRole('button', { name: 'eu-west' });
		await trigger.focus();
		await page.keyboard.press('Enter');
		const menu = dialog.getByRole('menu');
		await expect(menu).toBeVisible();
		const radio = (name: string) => menu.getByRole('menuitemradio', { name });
		await expect(radio('eu-west')).toBeFocused();
		await page.keyboard.press('u');
		await expect(radio('us-east')).toBeFocused();
		await pass(page, 600);
		await page.keyboard.type('eu');
		await expect(radio('eu-west'), '"eu" goes to eu-west, not to us-east').toBeFocused();
	});

	test('Enter chooses an item, closes the menu, and returns focus to the trigger', async ({
		page
	}) => {
		const menu = await openByKey(page, 'Actions for web-02');
		await page.keyboard.press('Enter');
		await expect(menu).toHaveCount(0);
		await expect(button(page, 'Actions for web-02')).toBeFocused();
		await expect(row(page, 'web-02')).toContainText('Pinned');
	});

	test('Tab closes it and moves to the next field; Shift+Tab to the one before', async ({
		page
	}) => {
		let menu = await openByKey(page, 'Actions for web-01');
		await page.keyboard.press('Tab');
		await expect(menu).toHaveCount(0);
		await expect(button(page, 'Actions for web-02')).toBeFocused();

		menu = await openByKey(page, 'Actions for web-02');
		await page.keyboard.press('Shift+Tab');
		await expect(menu).toHaveCount(0);
		await expect(button(page, 'Actions for web-01')).toBeFocused();
	});
});

test.describe('pointer', () => {
	test('a click opens it with focus on the menu; the pointer over an item focuses it', async ({
		page
	}) => {
		const menu = await openByClick(page, 'Actions for web-01');
		await expect(menu).toBeFocused();
		await item(menu, 'Archive').hover();
		await expect(item(menu, 'Archive')).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(item(menu, 'Move to group')).toBeFocused();
	});

	test('a click on an item chooses it and closes the menu', async ({ page }) => {
		const menu = await openByClick(page, 'Actions for web-02');
		await item(menu, 'Archive').click();
		await expect(menu).toHaveCount(0);
		await expect(row(page, 'web-02')).toContainText('Archived');
		await expect(button(page, 'Actions for web-02')).toBeFocused();
	});

	test('a press on the trigger dragged onto an item and released there chooses it', async ({
		page
	}) => {
		const trigger = center(await visibleBox(button(page, 'Actions for web-02')));
		await page.mouse.move(trigger.x, trigger.y);
		await page.mouse.down();
		const menu = menuOf(page, 'Actions for web-02');
		await expect(menu).toBeVisible();
		await waitForStillPage(page);
		await mouseThrough(page, line(trigger, center(await visibleBox(item(menu, 'Archive'))), 8));
		await page.mouse.up();
		await expect(menu).toHaveCount(0);
		await expect(row(page, 'web-02')).toContainText('Archived');
	});

	test('releasing the opening press away from the items chooses nothing', async ({ page }) => {
		const before = await page.getByRole('list', { name: 'Hosts' }).first().innerText();
		const trigger = center(await visibleBox(button(page, 'Actions for web-02')));
		await page.mouse.move(trigger.x, trigger.y);
		await page.mouse.down();
		await expect(menuOf(page, 'Actions for web-02')).toBeVisible();
		await mouseThrough(page, line(trigger, { x: trigger.x - 300, y: trigger.y + 4 }, 8));
		await page.mouse.up();
		await frames(page, 3);
		expect(await page.getByRole('list', { name: 'Hosts' }).first().innerText()).toBe(before);
	});

	test('a press outside closes it, and focus goes where the press put it', async ({ page }) => {
		let menu = await openByClick(page, 'Actions for web-01');
		await page.getByRole('heading', { name: 'DropdownMenu', level: 1 }).click();
		await expect(menu).toHaveCount(0);
		await expect(button(page, 'Actions for web-01')).not.toBeFocused();

		menu = await openByClick(page, 'Actions for web-01');
		const columns = await openByClick(page, 'Columns');
		await expect(menu).toHaveCount(0);
		await expect(columns).toBeFocused();
	});

	test('a press that starts in the menu and ends outside leaves it open', async ({ page }) => {
		const menu = await openByClick(page, 'Actions for web-01');
		await waitForStillPage(page);
		const start = center(await visibleBox(item(menu, 'Rename...')));
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await mouseThrough(page, line(start, { x: start.x - 400, y: start.y + 100 }, 8));
		await page.mouse.up();
		await frames(page, 3);
		await expect(menu).toBeVisible();
		await expect(page.getByRole('dialog')).toHaveCount(0);
	});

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

	test('the sidebar row action stays shown while its menu is open', async ({ page }) => {
		const trigger = button(page, 'More for web-02');
		const menu = await openByClick(page, 'More for web-02');
		await item(menu, 'Archive').hover();
		await waitForStillPage(page);
		expect(
			await trigger.evaluate((el) => {
				const s = getComputedStyle(el);
				return [s.opacity, s.visibility];
			})
		).toEqual(['1', 'visible']);
	});
});

test.describe('checkbox and radio items', () => {
	test('a checkbox item toggles with a click, Space, and Enter, and this menu stays open', async ({
		page
	}) => {
		const menu = await openByClick(page, 'Columns');
		await expect(menu.getByRole('group', { name: 'Show columns' })).toBeVisible();
		const box = (name: string) => menu.getByRole('menuitemcheckbox', { name });
		await expect(box('Region')).toHaveAttribute('aria-checked', 'false');
		await box('Region').click();
		await expect(box('Region')).toHaveAttribute('aria-checked', 'true');
		await expect(menu).toBeVisible();
		await expect(page.getByRole('columnheader', { name: 'Region' })).toBeVisible();

		await page.keyboard.press('ArrowDown');
		await expect(box('Status')).toBeFocused();
		await page.keyboard.press(' ');
		await expect(box('Status')).toHaveAttribute('aria-checked', 'false');
		await expect(menu).toBeVisible();
		await expect(page.getByRole('columnheader', { name: 'Status' })).toHaveCount(0);

		await page.keyboard.press('Home');
		await expect(box('Group')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(box('Group')).toHaveAttribute('aria-checked', 'false');
		await expect(menu).toBeVisible();
	});

	test('a radio item checks its value; Enter closes the menu, Space keeps it open', async ({
		page
	}) => {
		await openByKey(page, 'Sort by name');
		// The menu takes its name from the trigger, whose label follows the choice.
		const menu = page.getByRole('menu');
		await expect(menu.getByRole('group', { name: 'Sort by' })).toBeVisible();
		const radio = (name: string) => menu.getByRole('menuitemradio', { name });
		await expect(radio('Name'), 'focus skips the label').toBeFocused();
		await expect(radio('Name')).toHaveAttribute('aria-checked', 'true');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(menu).toHaveCount(0);
		const trigger = button(page, 'Sort by group');
		await expect(trigger).toBeFocused();

		await page.keyboard.press('Enter');
		await expect(menu).toBeVisible();
		await expect(radio('Group')).toHaveAttribute('aria-checked', 'true');
		await expect(radio('Name')).toHaveAttribute('aria-checked', 'false');
		await page.keyboard.press('End');
		await page.keyboard.press(' ');
		await expect(radio('Status')).toHaveAttribute('aria-checked', 'true');
		await expect(radio('Group')).toHaveAttribute('aria-checked', 'false');
		await expect(menu).toBeVisible();
		await expect(button(page, 'Sort by status')).toBeVisible();
	});
});

test.describe('items', () => {
	test('a shortcut is not part of the item name', async ({ page }) => {
		const menu = await openByClick(page, 'Deployment');
		await expect(item(menu, 'Redeploy')).toBeVisible();
		await expect(item(menu, 'Copy deployment ID')).toBeVisible();
	});

	test('a link item follows its link when chosen', async ({ page }) => {
		const menu = await openByKey(page, 'Deployment');
		await expect(item(menu, 'Open logs')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(menu).toHaveCount(0);
		await expect(page).toHaveURL(/#deployment-logs$/);
	});

	test('an item that opens a dialog gets focus back to its trigger when the dialog closes', async ({
		page
	}) => {
		const menu = await openByKey(page, 'Actions for web-02');
		await page.keyboard.press('r');
		await expect(item(menu, 'Rename...')).toBeFocused();
		await page.keyboard.press('Enter');
		const dialog = page.getByRole('dialog', { name: 'Rename web-02' });
		await expect(dialog).toBeVisible();
		await expect(menu).toHaveCount(0);
		await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Actions for web-02')).toBeFocused();
	});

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

	test('ArrowRight, Enter and Space open it on its first item; ArrowLeft and Escape close only it', async ({
		page
	}) => {
		const { menu, sub } = await openOnMove(page);
		const content = subContent(page);
		for (const [open, close] of [
			['ArrowRight', 'ArrowLeft'],
			['Enter', 'Escape'],
			[' ', 'ArrowLeft']
		]) {
			const key = open === ' ' ? 'Space' : open;
			await page.keyboard.press(open);
			await expect(content, key).toBeVisible();
			await expect(sub).toHaveAttribute('aria-expanded', 'true');
			await expect(content.getByRole('menuitemradio', { name: 'storefront' })).toBeFocused();
			await expect(content.getByRole('menuitemradio', { name: 'storefront' })).toHaveAttribute(
				'aria-checked',
				'true'
			);
			await page.keyboard.press(close);
			await expect(content, `${close} after ${key}`).toHaveCount(0);
			await expect(menu).toBeVisible();
			await expect(sub).toBeFocused();
		}
	});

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

	test('choosing in it closes every menu and returns focus to the trigger', async ({ page }) => {
		const { menu } = await openOnMove(page);
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowDown');
		await expect(
			subContent(page).getByRole('menuitemradio', { name: 'billing-api' })
		).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(subContent(page)).toHaveCount(0);
		await expect(menu).toHaveCount(0);
		await expect(button(page, 'Actions for web-01')).toBeFocused();
		await expect(row(page, 'web-01')).toContainText('billing-api');
	});

	test('the pointer resting on its trigger opens it, and so does a click', async ({ page }) => {
		let menu = await openByClick(page, 'Actions for web-01');
		await item(menu, 'Move to group').hover();
		await expect(subContent(page)).toBeVisible();
		await page.keyboard.press('Escape');
		await page.keyboard.press('Escape');
		await expect(menu).toHaveCount(0);

		menu = await openByClick(page, 'Actions for web-01');
		await item(menu, 'Move to group').click();
		await expect(subContent(page)).toBeVisible();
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

	test('resting on another item on the way gives it focus and closes the submenu', async ({
		page
	}) => {
		const menu = await openByClick(page, 'Actions for web-01');
		const trigger = item(menu, 'Move to group');
		await trigger.hover();
		const content = subContent(page);
		await expect(content).toBeVisible();
		const remove = item(menu, 'Delete...');
		const box = await visibleBox(remove);
		const from = center(await visibleBox(trigger));
		await mouseThrough(
			page,
			line(from, { x: box.x + box.width - 6, y: box.y + box.height / 2 }, 4)
		);
		await expect(remove).toBeFocused();
		await expect(content).toHaveCount(0);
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

test.describe('inside a dialog', () => {
	test('it renders in the dialog, and Escape closes the menu before the dialog', async ({
		page
	}) => {
		await button(page, 'Host settings').click();
		const dialog = page.getByRole('dialog', { name: 'web-01 settings' });
		await expect(dialog).toBeVisible();
		const trigger = dialog.getByRole('button', { name: 'eu-west' });
		await trigger.click();
		const menu = dialog.getByRole('menu');
		await expect(menu).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(menu).toHaveCount(0);
		await expect(dialog).toBeVisible();
		await expect(trigger).toBeFocused();

		await page.keyboard.press('ArrowDown');
		await expect(menu.getByRole('menuitemradio', { name: 'eu-west' })).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(menu).toHaveCount(0);
		await expect(dialog.getByRole('button', { name: 'us-east' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Host settings')).toBeFocused();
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

	test('with no room below, it opens above and never covers its trigger', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const trigger = button(page, 'Deployment');
		await bringNear(page, trigger, 'bottom', 10);
		const menu = await openByClick(page, 'Deployment');
		await waitForStillPage(page);
		const t = await visibleBox(trigger);
		const m = await visibleBox(menu);
		expect(await sideWithRoom(page, t, m, 'bottom', 4), 'no room below').toBe('top');
		expect(await menu.getAttribute('data-side')).toBe('top');
		expectPlaced(m, t, 'top', 4, 'start');
		await expectInViewport(page, m, 8);
	});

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

	test('under reduced motion it opens and closes at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const menu = await openByClick(page, 'Columns');
		expect(await running(menu)).toBe(0);
		expect(await menu.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
		await page.keyboard.press('Escape');
		const left = await page.evaluate(
			() =>
				[...document.querySelectorAll('[data-slot="dropdown-menu-content"]')].filter((el) =>
					el
						.getAnimations()
						.some(
							(a) => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 1
						)
				).length
		);
		expect(left).toBe(0);
		await expect(menu).toHaveCount(0);
	});
});

test.describe('closing', () => {
	test('it fades the menu out over several frames', { tag: '@motion' }, async ({ page }) => {
		const menu = await openByClick(page, 'Actions for web-01');
		await waitForStillPage(page);
		const recorded = await record(menu, shown, () => press(page, 'Escape'), 400);
		expectFadeOut(recorded.map((frame) => frame.value));
	});

	test(
		'opening it again while it closes turns the same menu around from where it got',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const menu = await openByClick(page, 'Actions for web-01');
			await waitForStillPage(page);
			await expectTurnaround(
				page.locator('[data-slot="dropdown-menu-content"]'),
				() => press(page, 'Escape'),
				() => press(page, 'ArrowDown')
			);
			await expect(menu.getByRole('menuitem').first()).toBeFocused();
		}
	);

	test(
		'while it closes, a press on an item chooses nothing and reaches the page under it',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const menu = await openByClick(page, 'Actions for web-01');
			await waitForStillPage(page);
			const at = center(await visibleBox(item(menu, 'Archive')));
			await expectPressThrough(menu, at, () => press(page, 'Escape'));
			await expect(menu).toHaveCount(0);
			await expect(row(page, 'web-01')).not.toContainText('Archived');
		}
	);

	test('an endless animation inside does not keep it open', async ({ page }) => {
		const menu = await openByClick(page, 'Actions for web-01');
		await waitForStillPage(page);
		await spin(menu);
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-slot="dropdown-menu-content"]')).toBeHidden();
		await expect(button(page, 'Actions for web-01')).toBeFocused();
	});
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
});
