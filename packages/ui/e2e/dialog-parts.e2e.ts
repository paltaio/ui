import { modifiers } from '@paltaio/ui-tokens/appearance';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, waitForStillPage } from './animation.js';
import { axeViolations } from './axe.js';
import { scrollTop } from './dom.js';
import { openForced } from './forced-colors.js';
import { open } from './gallery.js';
import { center, line, rect, visibleBox } from './geometry.js';
import { button, openDialog, viewport } from './overlay.js';
import { colorAt, decode } from './paint.js';
import { Finger } from './pointer.js';
import { pixels } from './tokens.js';

/** Opens a dialog as `openDialog` does, then waits for it to come to rest. */
async function openStill(page: Page, trigger: string, name = trigger) {
	const dialog = await openDialog(page, trigger, name);
	await waitForStillPage(page);
	return dialog;
}

const part = (dialog: Locator, name: 'header' | 'body' | 'footer') =>
	dialog.locator(`[data-slot="dialog-${name}"]:visible`);

/** The scroller of a body: the viewport of its scroll area. */
const scroller = (body: Locator) => body.locator('[data-slot="scroll-area-viewport"]');

const tabNames = ['From a file', 'From the network', 'Schedule', 'Notes'];

/**
 * Selects each tab of Import hosts with a click and fails unless the tab list, the footer and the
 * dialog keep the boxes they had on the first. Scrolls each body that overflows with the wheel,
 * which must scroll it and leave the dialog at its top. Returns how many bodies scrolled.
 */
async function expectStillAcrossTabs(page: Page, dialog: Locator) {
	const list = dialog.getByRole('tablist', { name: 'Ways to import' });
	const boxes = async () => [
		await visibleBox(list),
		await visibleBox(part(dialog, 'footer')),
		await visibleBox(dialog)
	];
	const rest = await boxes();
	let scrolled = 0;
	for (const name of tabNames) {
		const tab = dialog.getByRole('tab', { name, exact: true });
		await tab.click();
		await expect(tab).toHaveAttribute('aria-selected', 'true');
		await waitForStillPage(page);
		expect(await boxes(), name).toEqual(rest);

		const view = scroller(part(dialog, 'body'));
		const overflow = await view.evaluate((el) => el.scrollHeight - el.clientHeight);
		if (overflow > 100) {
			const middle = center(await visibleBox(view));
			await page.mouse.move(middle.x, middle.y);
			await page.mouse.wheel(0, 400);
			await expect.poll(() => scrollTop(view), `${name} body scrolls`).toBeGreaterThan(0);
			expect(await scrollTop(dialog), `${name}: the dialog does not scroll`).toBe(0);
			expect(await boxes(), `${name}, scrolled`).toEqual(rest);
			scrolled++;
		}
	}
	return scrolled;
}

test('Import hosts at 1440x900 holds its tab list and footer still across the tabs', async ({
	page
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await open(page, '/dialog');
	const dialog = await openStill(page, 'Import hosts');
	await expect(dialog).not.toHaveAttribute('data-side');
	expect(await expectStillAcrossTabs(page, dialog), 'bodies that scroll').toBeGreaterThan(0);
});

/** The device pixel rows of a page column from `top` to `bottom`, each with the CSS y of its middle. */
async function column(page: Page, x: number, top: number, bottom: number) {
	const clip = {
		x: Math.floor(x),
		y: Math.floor(top),
		width: 1,
		height: Math.ceil(bottom) - Math.floor(top)
	};
	const image = await decode(page, await page.screenshot({ clip, animations: 'disabled' }));
	const scale = image.height / clip.height;
	return Array.from({ length: image.height }, (_, row) => ({
		y: clip.y + (row + 0.5) / scale,
		rgb: image.data.slice(row * image.width * 4, row * image.width * 4 + 3)
	}));
}

/** The largest channel step between two colors. */
const step = (a: number[], b: number[]) => Math.max(...a.map((c, i) => Math.abs(c - b[i])));

test('no shade at the edges of the Edit group body', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await open(page, '/dialog');
	const dialog = await openStill(page, 'Edit group');
	const body = part(dialog, 'body');
	await scroller(body).evaluate((el) => {
		el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
	});
	await frames(page, 2);
	const box = await rect(body);
	// A column in the body's start padding, which no content covers.
	const x = box.x + 6;
	const [top, bottom] = [box.y, box.y + box.height];
	const rows = await column(page, x, top, bottom);
	const at = (y: number) => rows.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
	const steps: string[] = [];
	for (const row of rows) {
		const under = row.y - top;
		const over = bottom - row.y;
		const deeper =
			under >= 2 && under <= 6 ? at(row.y + 40) : over >= 2 && over <= 6 ? at(row.y - 40) : null;
		if (deeper && step(row.rgb, deeper.rgb) > 2) {
			steps.push(`${Math.round(row.y - top)}px into the body: ${step(row.rgb, deeper.rgb)}`);
		}
	}
	expect(steps).toEqual([]);
});

test('scroll padding when Tab and Shift+Tab move through Edit group', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await open(page, '/dialog');
	const dialog = await openStill(page, 'Edit group');
	const body = part(dialog, 'body');
	const view = scroller(body);
	const fields = body.locator('form').locator('input, select, textarea');
	await expect(fields.first()).toBeFocused();
	const firstName = await fields.first().getAttribute('name');
	const header = await rect(part(dialog, 'header'));
	const edges = {
		header: header.y + header.height,
		footer: (await rect(part(dialog, 'footer'))).y
	};
	const scrolled = { down: 0, up: 0 };
	const misses: string[] = [];
	/** Presses the key, then returns the field it focused, or null once focus left the form. */
	const press = async (key: string) => {
		const before = await scrollTop(view);
		await page.keyboard.press(key);
		await frames(page, 2);
		const after = await scrollTop(view);
		const field = await page.evaluate(() => {
			const el = document.activeElement;
			if (!el?.closest('form')) return null;
			const box = (el.closest('[data-slot="input"], .palta-select') ?? el).getBoundingClientRect();
			return { name: el.getAttribute('name'), top: box.top, bottom: box.bottom };
		});
		if (!field) return null;
		if (after > before) {
			scrolled.down++;
			const gap = edges.footer - field.bottom;
			if (gap < 8)
				misses.push(`${key} to ${field.name}: ${Math.round(gap)}px over the footer line`);
		} else if (after < before) {
			scrolled.up++;
			const gap = field.top - edges.header;
			if (gap < 8)
				misses.push(`${key} to ${field.name}: ${Math.round(gap)}px under the header line`);
		}
		return field;
	};
	for (let i = 0; i < 30; i++) if (!(await press('Tab'))) break;
	for (let i = 0; i < 30; i++) {
		const field = await press('Shift+Tab');
		if (field?.name === firstName) break;
	}
	await expect(fields.first(), 'back on the first field').toBeFocused();
	expect(scrolled.down, 'Tab scrolled the body').toBeGreaterThan(0);
	expect(scrolled.up, 'Shift+Tab scrolled the body').toBeGreaterThan(0);
	expect(misses).toEqual([]);
});

/**
 * The items of an open dialog that start their line and do not start `inset` pixels from the
 * dialog's start edge: the title, the description, every label, note, paragraph and list item by
 * its text, or by its box when it draws one, and every control, link, tab, row and footer start
 * slot by its box. Items inside another item's box, items positioned out of the flow or scrolled
 * out of view, a nested dialog's items and the buttons of the footer's row are left out; `tabs`
 * leaves the tabs out.
 */
function offInset(dialog: Locator, inset: number, tabs = true) {
	return dialog.evaluate(
		(dialog, { inset, tabs }) => {
			const boxes =
				'[data-slot="input"], .palta-select, textarea, .palta-checkbox, [role="tab"], a, button, .dialog-rows > li, [data-slot="dialog-footer-start"]';
			const texts =
				'.palta-dialog-title, .palta-dialog-description, .palta-field-label, .palta-field-description, p, h3, pre, li';
			const edge = dialog.getBoundingClientRect().left;
			const own = (el: Element) => el.closest('dialog') === dialog;
			const inFlow = (el: Element) => {
				for (let node: Element | null = el; node && node !== dialog; node = node.parentElement) {
					if (['absolute', 'fixed'].includes(getComputedStyle(node).position)) return false;
				}
				return true;
			};
			/** The element's rows that its scrolling ancestors inside the dialog show. */
			const shownRows = (el: Element) => {
				let { top, bottom } = el.getBoundingClientRect();
				for (let node = el.parentElement; node && node !== dialog; node = node.parentElement) {
					const style = getComputedStyle(node);
					if (style.overflowY === 'visible' && style.overflowX === 'visible') continue;
					const view = node.getBoundingClientRect();
					top = Math.max(top, view.top);
					bottom = Math.min(bottom, view.bottom);
				}
				return { top, bottom };
			};
			/** Whether the element draws a box of its own: a fill, a border or a shadow. */
			const drawsBox = (style: CSSStyleDeclaration) =>
				style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
				Number.parseFloat(style.borderLeftWidth) > 0 ||
				style.boxShadow !== 'none';
			const items = new Map<Element, { x: number; top: number; bottom: number }>();
			for (const [selector, kind] of [
				[boxes, 'box'],
				[texts, 'text']
			] as const) {
				for (const el of dialog.querySelectorAll(selector)) {
					const box = el.getBoundingClientRect();
					if (items.has(el) || !own(el) || box.width === 0 || box.height === 0) continue;
					if (!el.checkVisibility({ visibilityProperty: true }) || !inFlow(el)) continue;
					if (!tabs && el.matches('[role="tab"]')) continue;
					if (
						el.closest('.palta-dialog-footer') &&
						!el.matches('[data-slot="dialog-footer-start"]')
					)
						continue;
					const holder = el.parentElement?.closest(boxes);
					if (holder && dialog.contains(holder)) continue;
					const rows = shownRows(el);
					if (rows.bottom <= rows.top) continue;
					const style = getComputedStyle(el);
					const x =
						kind === 'box' || drawsBox(style)
							? box.left
							: box.left +
								Number.parseFloat(style.borderLeftWidth) +
								Number.parseFloat(style.paddingLeft);
					items.set(el, { x, ...rows });
				}
			}
			const sameLine = (a: { top: number; bottom: number }, b: { top: number; bottom: number }) =>
				Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >
				0.5 * Math.min(a.bottom - a.top, b.bottom - b.top);
			const name = (el: Element) =>
				`${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''} "${(el.textContent ?? '').trim().slice(0, 24)}"`;
			const misses: string[] = [];
			for (const [el, item] of items) {
				const later = [...items].some(
					([other, o]) =>
						other !== el &&
						!other.contains(el) &&
						!el.contains(other) &&
						o.x < item.x - 1 &&
						sameLine(item, o)
				);
				if (!later && Math.abs(item.x - edge - inset) > 0.5) {
					misses.push(`${name(el)} at ${Math.round((item.x - edge) * 10) / 10}px`);
				}
			}
			return misses;
		},
		{ inset, tabs }
	);
}

for (const [width, height] of [
	[1440, 900],
	[390, 844]
]) {
	test(`shared start inset of every gallery dialog at ${width}x${height}`, async ({ page }) => {
		test.slow();
		await page.setViewportSize({ width, height });
		await open(page, '/dialog');
		const inset = await pixels(page, '--palta-space-5');
		const opened = page.locator('dialog[open]');
		const top = opened.last();
		const triggers = page.locator('[aria-haspopup="dialog"]:not(dialog *)');
		const count = await triggers.count();
		expect(count, 'dialog triggers on the page').toBeGreaterThan(10);
		const misses: string[] = [];
		const check = async (where: string, tabs = true) => {
			for (const miss of await offInset(top, inset, tabs)) misses.push(`${where}: ${miss}`);
		};
		const title = async () =>
			(await top.locator('.palta-dialog-title').first().textContent())?.trim();
		for (let i = 0; i < count; i++) {
			await triggers.nth(i).click();
			await expect(opened).toHaveCount(1);
			await waitForStillPage(page);
			const name = await title();
			await check(`${name}`);
			const tabs = top.getByRole('tab');
			const tabCount = await tabs.count();
			for (let t = 1; t < tabCount; t++) {
				await tabs.nth(t).click();
				await waitForStillPage(page);
				await check(`${name}, ${await tabs.nth(t).textContent()}`, false);
			}
			const inner = top.locator('[aria-haspopup="dialog"]:not(dialog dialog *)');
			const innerCount = await inner.count();
			for (let n = 0; n < innerCount; n++) {
				await inner.nth(n).click();
				await expect(opened).toHaveCount(2);
				await waitForStillPage(page);
				await check(`${name} > ${await title()}`);
				await page.keyboard.press('Escape');
				await expect(opened).toHaveCount(1);
			}
			await page.keyboard.press('Escape');
			await expect(opened).toHaveCount(0);
		}
		expect(misses).toEqual([]);
	});
}

test('bottom safe area through a real inset in Chromium', async ({ page, browserName }) => {
	test.skip(browserName !== 'chromium', 'only Chromium can override the safe area insets');
	await page.setViewportSize({ width: 1440, height: 900 });
	await open(page, '/dialog');
	await page.evaluate(() =>
		document
			.querySelector('meta[name="viewport"]')
			?.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover')
	);
	const session = await page.context().newCDPSession(page);
	await session.send('Emulation.setSafeAreaInsetsOverride', {
		insets: { bottom: 30, bottomMax: 30 }
	});
	for (const [trigger, name, expected] of [
		['Bottom sheet', 'Deploy details', '50px'],
		['End sheet', 'Deploy details', '50px'],
		['Edit group', 'Edit group', '20px']
	] as const) {
		const dialog = await openStill(page, trigger, name);
		const end = await part(dialog, 'footer').evaluate((el) => getComputedStyle(el).paddingBottom);
		expect(end, trigger).toBe(expected);
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
	}
});

test('the close button is the last tab stop and returns focus to the trigger', async ({ page }) => {
	await open(page, '/dialog');
	const group = await openStill(page, 'Edit group');
	const first = part(group, 'body').locator('form').locator('input, select, textarea').first();
	await expect(first).toBeFocused();
	await page.keyboard.press('Shift+Tab');
	const close = group.getByRole('button', { name: 'Close', exact: true });
	await expect(close).toBeFocused();
	await close.click();
	await expect(group).toHaveCount(0);
	await expect(button(page, 'Edit group')).toBeFocused();
});

test('focus ring of the Notes panel in Import hosts', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await open(page, '/dialog');
	const dialog = await openStill(page, 'Import hosts');
	const notes = dialog.getByRole('tab', { name: 'Notes', exact: true });
	for (
		let i = 0;
		i < tabNames.length && !(await notes.evaluate((el) => el === document.activeElement));
		i++
	)
		await page.keyboard.press('ArrowRight');
	await expect(notes).toBeFocused();
	await page.keyboard.press('Tab');
	const panel = dialog.getByRole('tabpanel', { name: 'Notes' });
	await expect(panel).toBeFocused();
	await waitForStillPage(page);

	const box = await visibleBox(panel);
	const y = box.y + box.height / 2;
	const inner = await colorAt(page, { x: box.x + 12, y });
	let largest = 0;
	for (const d of [0.5, 1.5, 2.5, 3.5, 4.5]) {
		largest = Math.max(largest, step(await colorAt(page, { x: box.x + d, y }), inner));
	}
	expect(largest, 'the ring against the panel a few pixels in').toBeGreaterThan(20);
});

test('header and footer lines in forced colors, with no border on the body', async ({ page }) => {
	await openForced(page, '/dialog');
	const dialog = await openStill(page, 'Edit group');
	const widths = await dialog.evaluate((el) => {
		const width = (name: string, side: 'borderTopWidth' | 'borderBottomWidth') => {
			const node = el.querySelector(`[data-slot="dialog-${name}"]`);
			if (!node) throw new Error(`no dialog-${name}`);
			return getComputedStyle(node)[side];
		};
		return {
			header: width('header', 'borderBottomWidth'),
			bodyTop: width('body', 'borderTopWidth'),
			bodyBottom: width('body', 'borderBottomWidth'),
			footer: width('footer', 'borderTopWidth')
		};
	});
	expect(widths).toEqual({ header: '1px', bodyTop: '0px', bodyBottom: '0px', footer: '1px' });
});

for (const theme of modifiers.theme.contexts) {
	test(`the dialogs with parts have no axe violations in ${theme}`, async ({ page }) => {
		await open(page, '/dialog', { theme });
		for (const trigger of ['Edit group', 'Import hosts', 'End sheet', 'Bottom sheet']) {
			await button(page, trigger).click();
			const dialog = page.getByRole('dialog');
			await expect(dialog).toBeVisible();
			await waitForStillPage(page);
			expect(await axeViolations(page, dialog), trigger).toEqual([]);
			await page.keyboard.press('Escape');
			await expect(dialog).toHaveCount(0);
		}
	});
}

test('a mouse drag on the body scrollbar of Bottom sheet scrolls and leaves the sheet', async ({
	page
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await open(page, '/dialog');
	const dialog = await openStill(page, 'Bottom sheet', 'Deploy details');
	const rest = await visibleBox(dialog);
	const body = part(dialog, 'body');
	const view = scroller(body);
	const middle = center(await visibleBox(view));
	await page.mouse.move(middle.x, middle.y);
	const thumb = body.locator('[data-slot="scroll-area-thumb"]');
	await expect(thumb).toBeVisible();
	const start = center(await visibleBox(thumb));
	const distance = Math.min(rest.height / 4 + 40, (await viewport(page)).height - start.y - 2);
	expect(distance, 'the drag can pass a quarter of the sheet').toBeGreaterThan(rest.height / 4);

	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	for (const point of line(start, { x: start.x, y: start.y + distance }, 30)) {
		await page.mouse.move(point.x, point.y);
		await frames(page, 1);
	}
	expect(await visibleBox(dialog), 'the sheet during the drag').toEqual(rest);
	await page.mouse.up();
	await frames(page, 5);
	expect(await scrollTop(view), 'the body scrolled').toBeGreaterThan(0);
	await expect(dialog).toHaveAttribute('data-state', 'open');
	expect(await visibleBox(dialog), 'the sheet after the release').toEqual(rest);
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	async function openBottomSheet(page: Page) {
		await open(page, '/dialog');
		await button(page, 'Bottom sheet').tap();
		const dialog = page.getByRole('dialog', { name: 'Deploy details' });
		await expect(dialog).toBeVisible();
		await waitForStillPage(page);
		return { dialog, rest: await visibleBox(dialog) };
	}

	test('a swipe down on the header of Bottom sheet closes it', async ({ page }) => {
		const { dialog, rest } = await openBottomSheet(page);
		const header = await visibleBox(part(dialog, 'header'));
		// The header's start padding, clear of the title and the close button.
		const start = { x: header.x + 8, y: header.y + header.height / 2 };
		const finger = await Finger.on(page);
		await finger.down(start);
		await finger.through(line(start, { x: start.x, y: start.y + rest.height / 4 + 60 }, 30));
		expect((await visibleBox(dialog)).y - rest.y, 'the sheet follows the finger').toBeGreaterThan(
			rest.height / 4
		);
		await finger.up();
		await expect(dialog).toHaveCount(0);
	});
});
