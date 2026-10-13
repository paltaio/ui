import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass, running, waitForStillPage } from './animation.js';
import { open } from './gallery.js';
import { center, line, visibleBox } from './geometry.js';
import {
	bringNear,
	expectInViewport,
	expectPlaced,
	expectStill,
	inset,
	sideWithRoom
} from './overlay.js';
import { mouseThrough } from './pointer.js';
import { pixels } from './tokens.js';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/**
 * Scrolls `target` into view and lets the page render, so the scroll is over before the pointer
 * comes: scrolling the page closes a tooltip.
 */
async function reveal(target: Locator) {
	await target.scrollIntoViewIfNeeded();
	await frames(target.page(), 3);
}

async function hover(target: Locator) {
	await reveal(target);
	await target.hover();
}

const tip = (page: Page, text: string | RegExp) =>
	page.getByRole('tooltip').filter({ hasText: text });

const openTips = (page: Page) => page.locator('[role="tooltip"]:not([data-state="closed"])');

interface Watch {
	start?: number;
	shown?: number;
	any?: boolean;
}

/**
 * Starts a stopwatch in the page: it notes when `event` first reaches `trigger`, when a tooltip
 * holding `text` first enters the page, and whether any tooltip entered at all.
 */
async function stopwatch(trigger: Locator, event: string, text = '') {
	await trigger.evaluate(
		(el, [type, wanted]) => {
			const watch: Watch = {};
			(window as Window & { watch?: Watch }).watch = watch;
			el.addEventListener(type, () => (watch.start ??= performance.now()), {
				capture: true,
				once: true
			});
			const seen = new Set(document.querySelectorAll('[role="tooltip"]'));
			const observer = new MutationObserver(() => {
				for (const node of document.querySelectorAll('[role="tooltip"]')) {
					if (seen.has(node)) continue;
					watch.any = true;
					if (wanted && (node.textContent ?? '').includes(wanted)) {
						watch.shown ??= performance.now();
						observer.disconnect();
					}
				}
			});
			observer.observe(document.body, { childList: true, subtree: true });
		},
		[event, text]
	);
}

async function watched(page: Page) {
	const watch = await page.evaluate(() => (window as Window & { watch?: Watch }).watch);
	if (!watch) throw new Error('no stopwatch in the page');
	return watch;
}

async function elapsed(page: Page) {
	const { start, shown } = await watched(page);
	if (start === undefined || shown === undefined) throw new Error('the stopwatch did not run');
	return shown - start;
}

const now = (page: Page) => page.evaluate(() => performance.now());

/** A spot on the page that is no tooltip trigger. */
async function away(page: Page) {
	const heading = await visibleBox(page.getByRole('heading', { name: 'Tooltip', level: 1 }));
	await page.mouse.move(heading.x + 4, heading.y + heading.height / 2);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/tooltip');
});

test.describe('opening', () => {
	test('a pointer resting on the trigger opens it after the delay; it describes the trigger', async ({
		page
	}) => {
		const search = button(page, 'Search');
		await stopwatch(search, 'pointerover', 'Search files');
		await hover(search);
		await expect(tip(page, 'Search files')).toBeVisible();
		const ms = await elapsed(page);
		expect(ms, 'not before the 500ms delay').toBeGreaterThanOrEqual(480);
		expect(ms).toBeLessThan(1200);
		await expect(search).toHaveAccessibleDescription(/Search files\s*Ctrl\s*K/);
		await expect(search).toHaveAttribute('data-state', 'open');
	});

	test('keyboard focus opens it at once, and Tab moves it to the next trigger', async ({
		page
	}) => {
		const edit = button(page, 'Edit').first();
		await page.getByRole('link', { name: 'Markdown' }).focus();
		await stopwatch(edit, 'focusin', 'Edit');
		await page.keyboard.press('Tab');
		await expect(edit).toBeFocused();
		await expect(tip(page, /^Edit$/)).toBeVisible();
		expect(await elapsed(page), 'opens at once').toBeLessThan(200);

		await page.keyboard.press('Tab');
		await expect(button(page, 'Duplicate')).toBeFocused();
		await expect(tip(page, 'Duplicate')).toBeVisible();
		await expect(tip(page, /^Edit$/)).toHaveCount(0);
		await expect(openTips(page)).toHaveCount(1);
	});

	test('a trigger named like its tooltip gets no description; one named otherwise does', async ({
		page
	}) => {
		const edit = button(page, 'Edit').first();
		await hover(edit);
		await expect(tip(page, /^Edit$/)).toBeVisible();
		await expect(edit).toHaveAccessibleDescription('');

		const today = button(page, 'Today');
		await hover(today);
		await expect(tip(page, 'Jump to today')).toBeVisible();
		await expect(today).toHaveAccessibleDescription('Jump to today');
	});

	test('once one closes, the next opens at once; after the skip window it waits again', async ({
		page
	}) => {
		await hover(button(page, 'Edit').first());
		await expect(tip(page, /^Edit$/)).toBeVisible();

		const duplicate = button(page, 'Duplicate');
		await stopwatch(duplicate, 'pointerover', 'Duplicate');
		await hover(duplicate);
		await expect(tip(page, 'Duplicate')).toBeVisible();
		expect(await elapsed(page), 'no delay right after a tooltip closed').toBeLessThan(200);
		await expect(openTips(page)).toHaveCount(1);

		await away(page);
		await expect(tip(page, 'Duplicate')).toHaveCount(0);
		await pass(page, 450);

		const download = button(page, 'Download');
		await stopwatch(download, 'pointerover', 'Download');
		await hover(download);
		await expect(tip(page, 'Download')).toBeVisible();
		expect(await elapsed(page), 'the full delay again').toBeGreaterThanOrEqual(480);
	});

	test('the controlled tooltip follows its button', async ({ page }) => {
		const region = page.getByRole('region', { name: 'Controlled' });
		await reveal(region);
		await region.getByRole('button', { name: 'Show tooltip' }).click();
		const shown = tip(page, 'Edit the snapshot name');
		await expect(shown).toBeVisible();
		await waitForStillPage(page);
		await frames(page, 30);
		await expect(shown, 'it stays open until the button hides it').toBeVisible();
		await expect(region.getByRole('button', { name: 'Hide tooltip' })).toBeVisible();
		const trigger = region.getByRole('button', { name: 'Edit' });
		expectPlaced(await visibleBox(shown), await visibleBox(trigger), 'right', 6, 'center');
		await region.getByRole('button', { name: 'Hide tooltip' }).click();
		await expect(shown).toHaveCount(0);
	});
});

test.describe('closing', () => {
	test('Escape closes it and focus stays on the trigger', async ({ page }) => {
		const edit = button(page, 'Edit').first();
		await page.getByRole('link', { name: 'Markdown' }).focus();
		await page.keyboard.press('Tab');
		await expect(tip(page, /^Edit$/)).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(tip(page, /^Edit$/)).toHaveCount(0);
		await expect(edit).toBeFocused();
	});

	test('the pointer leaving the trigger closes it', async ({ page }) => {
		await hover(button(page, 'Search'));
		await expect(tip(page, 'Search files')).toBeVisible();
		await away(page);
		await expect(tip(page, 'Search files')).toHaveCount(0);
		await expect(button(page, 'Search')).toHaveAttribute('data-state', 'closed');
	});

	test('a press on the trigger closes it, and the focus from the click opens nothing', async ({
		page
	}) => {
		const search = button(page, 'Search');
		await hover(search);
		await expect(tip(page, 'Search files')).toBeVisible();
		await page.mouse.down();
		await page.mouse.up();
		await expect(tip(page, 'Search files')).toHaveCount(0);
		await stopwatch(search, 'pointerover');
		await pass(page, 900);
		expect((await watched(page)).any ?? false, 'nothing opens while the pointer rests').toBe(false);

		const refresh = await visibleBox(button(page, 'Refresh'));
		await stopwatch(button(page, 'Refresh'), 'pointerover');
		await page.mouse.click(refresh.x + refresh.width / 2, refresh.y + refresh.height / 2);
		await pass(page, 900);
		expect((await watched(page)).any ?? false, 'a click opens nothing').toBe(false);
	});

	test('the pointer can move onto the tooltip and select its text', async ({ page }) => {
		const trigger = button(page, 'Retention');
		await hover(trigger);
		const long = tip(page, 'Snapshots older than 30 days');
		await expect(long).toBeVisible();
		await waitForStillPage(page);
		const box = await visibleBox(long);
		await mouseThrough(page, line(center(await visibleBox(trigger)), center(box), 12));
		await expect(long).toBeVisible();

		const y = box.y + 14;
		await page.mouse.move(box.x + 10, y);
		await page.mouse.down();
		await mouseThrough(page, line({ x: box.x + 10, y }, { x: box.x + box.width - 10, y }, 8));
		await page.mouse.up();
		expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toMatch(/Snapshots/);
		await expect(long).toBeVisible();

		await away(page);
		await expect(long).toHaveCount(0);
	});

	test('scrolling the page closes it', async ({ page }) => {
		await hover(button(page, 'Search'));
		await expect(tip(page, 'Search files')).toBeVisible();
		await inset(page).evaluate((el) => {
			el.scrollTop += 40;
		});
		await expect(tip(page, 'Search files')).toHaveCount(0);
	});

	test('a tap never opens a tooltip', { tag: '@touch' }, async ({ page }) => {
		const search = button(page, 'Search');
		await stopwatch(search, 'pointerdown');
		await search.tap();
		const tapped = await now(page);
		await pass(page, 900, tapped);
		expect((await watched(page)).any ?? false).toBe(false);
		await expect(page.getByRole('tooltip')).toHaveCount(0);
	});
});

test.describe('placement', () => {
	for (const side of ['top', 'right', 'bottom', 'left'] as const) {
		test(
			`the ${side} tooltip sits on its side, 6px away, centered, inside the viewport`,
			{ tag: '@motion' },
			async ({ page }) => {
				const name = side[0].toUpperCase() + side.slice(1);
				const trigger = button(page, name);
				await hover(trigger);
				const shown = tip(page, `Placed on the ${side}`);
				await expect(shown).toBeVisible();
				await waitForStillPage(page);
				const t = await visibleBox(trigger);
				const box = await visibleBox(shown);
				const expected = await sideWithRoom(page, t, box, side, 6);
				expect(await shown.getAttribute('data-side')).toBe(expected);
				expectPlaced(box, t, expected, 6, 'center');
				await expectInViewport(page, box, 8);
				await expectStill(shown);
			}
		);
	}

	test('bottom start lines up with the start edge of its trigger', async ({ page }) => {
		const trigger = button(page, 'Bottom start');
		await hover(trigger);
		const shown = tip(page, 'Aligned to the start edge');
		await expect(shown).toBeVisible();
		await waitForStillPage(page);
		expect(await shown.getAttribute('data-align')).toBe('start');
		expectPlaced(await visibleBox(shown), await visibleBox(trigger), 'bottom', 6, 'start');
	});

	test('a tooltip with no room on its side flips to the other', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 300 });
		const trigger = button(page, 'Top');
		await bringNear(page, trigger, 'top', 10);
		await hover(trigger);
		const shown = tip(page, 'Placed on the top');
		await expect(shown).toBeVisible();
		await waitForStillPage(page);
		const t = await visibleBox(trigger);
		const box = await visibleBox(shown);
		expect(await sideWithRoom(page, t, box, 'top', 6), 'no room above').toBe('bottom');
		expect(await shown.getAttribute('data-side')).toBe('bottom');
		expectPlaced(box, t, 'bottom', 6);
	});

	test('long text wraps at the tooltip width and stays inside a narrow viewport', async ({
		page
	}) => {
		const widest = await pixels(page, '--palta-measure-tooltip');
		for (const width of [1280, 360]) {
			await page.setViewportSize({ width, height: 700 });
			const trigger = button(page, 'Retention');
			await trigger.scrollIntoViewIfNeeded();
			await hover(trigger);
			const long = tip(page, 'Snapshots older than 30 days');
			await expect(long).toBeVisible();
			await waitForStillPage(page);
			const box = await visibleBox(long);
			expect(box.width, `${width}px`).toBeLessThanOrEqual(widest + 0.5);
			expect(box.height, 'wraps onto several lines').toBeGreaterThan(40);
			await expectInViewport(page, box, 8);
			await away(page);
			await expect(long).toHaveCount(0);
		}
	});

	test('under reduced motion it shows at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await hover(button(page, 'Search'));
		const shown = tip(page, 'Search files');
		await expect(shown).toBeVisible();
		expect(await running(shown)).toBe(0);
		expect(await shown.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
	});
});
