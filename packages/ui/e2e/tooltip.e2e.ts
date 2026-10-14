import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass, running, stretchDurations, waitForStillPage } from './animation.js';
import { countChanges } from './dom.js';
import { open } from './gallery.js';
import { center, line, visibleBox, type Box, type Point } from './geometry.js';
import { click, expectFadeOut, expectTurnaround, record, shown } from './motion.js';
import {
	bringNear,
	expectInViewport,
	expectPlaced,
	expectPressThrough,
	expectStill,
	inset,
	sideWithRoom,
	spin,
	type Side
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

test.describe('the pointer between the trigger and the tooltip', () => {
	const sides = ['top', 'right', 'bottom', 'left'] as const;
	const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;

	/** Opens the tooltip of a trigger in Sides and waits for it to stand still. */
	async function openSide(page: Page, name: Side) {
		const trigger = button(page, name[0].toUpperCase() + name.slice(1));
		await hover(trigger);
		const shown = tip(page, `Placed on the ${name}`);
		await expect(shown).toBeVisible();
		await waitForStillPage(page);
		const side = (await shown.getAttribute('data-side')) as Side;
		return { trigger, shown, side, t: await visibleBox(trigger), box: await visibleBox(shown) };
	}

	/**
	 * The point `distance` pixels out from the trigger's edge on `side`, across from the middle of
	 * the span the trigger shares with `box`, or of the edge without `box`.
	 */
	function outside(t: Box, side: Side, distance: number, box?: Box): Point {
		const mid = (start: number, size: number, other?: [number, number]) => {
			if (!other) return start + size / 2;
			const from = Math.max(start, other[0]);
			const to = Math.min(start + size, other[0] + other[1]);
			return (from + to) / 2;
		};
		const x = mid(t.x, t.width, box && [box.x, box.width]);
		const y = mid(t.y, t.height, box && [box.y, box.height]);
		if (side === 'top') return { x, y: t.y - distance };
		if (side === 'bottom') return { x, y: t.y + t.height + distance };
		if (side === 'left') return { x: t.x - distance, y };
		return { x: t.x + t.width + distance, y };
	}

	/** Counts the times the trigger's tooltip closes from now on. */
	const countCloses = (trigger: Locator) => countChanges(trigger, 'data-state', 'closed');

	for (const name of sides) {
		test(`crossing the gap onto the ${name} tooltip keeps it open`, async ({ page }) => {
			const { trigger, shown, side, t, box } = await openSide(page, name);
			const closes = await countCloses(trigger);
			const gap = outside(t, side, 3, box);
			await mouseThrough(page, line(center(t), gap, 4));
			await mouseThrough(page, line(gap, center(box), 4));
			await frames(page, 10);
			expect(await closes()).toBe(0);
			await expect(trigger).toHaveAttribute('data-state', 'open');
			await expect(shown).toBeVisible();
		});

		test(`leaving the ${name} trigger in any other direction closes the tooltip`, async ({
			page
		}) => {
			const { side } = await openSide(page, name);
			for (const direction of sides.filter((other) => other !== side)) {
				const { trigger, shown, t } = await openSide(page, name);
				await mouseThrough(page, line(center(t), outside(t, direction, 4), 4));
				await expect(trigger, `leaving ${direction}`).toHaveAttribute('data-state', 'closed');
				await expect(shown, `leaving ${direction}`).toBeHidden();
			}
		});
	}

	test('the pointer resting in the gap keeps the tooltip open', async ({ page }) => {
		const { trigger, shown, side, t, box } = await openSide(page, 'top');
		const closes = await countCloses(trigger);
		const gap = outside(t, side, 3, box);
		await mouseThrough(page, line(center(t), gap, 4));
		await pass(page, 300);
		expect(await closes(), 'closes while the pointer rests in the gap').toBe(0);
		await mouseThrough(page, line(gap, center(box), 4));
		await expect(trigger).toHaveAttribute('data-state', 'open');
		await expect(shown).toBeVisible();
	});

	test(
		'leaving the trigger away from the tooltip closes it within a frame',
		{ tag: '@motion' },
		async ({ page }) => {
			const { trigger, side, t } = await openSide(page, 'top');
			await trigger.evaluate((el) => {
				const times: { left?: number; closed?: number } = {};
				(window as Window & { leaving?: typeof times }).leaving = times;
				el.addEventListener('pointerleave', () => (times.left ??= performance.now()), {
					capture: true
				});
				new MutationObserver(() => {
					if (el.getAttribute('data-state') === 'closed') times.closed ??= performance.now();
				}).observe(el, { attributes: true, attributeFilter: ['data-state'] });
			});
			const to = outside(t, opposite[side], 4);
			await page.mouse.move(to.x, to.y);
			await expect(trigger).toHaveAttribute('data-state', 'closed');
			const { left, closed } = await page.evaluate(
				() => (window as Window & { leaving?: { left?: number; closed?: number } }).leaving ?? {}
			);
			if (left === undefined || closed === undefined) throw new Error('no leave or no close seen');
			expect(closed - left, 'milliseconds from leaving the trigger to closing').toBeLessThan(
				1000 / 60
			);
		}
	);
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

test.describe('exit', () => {
	const controlled = (page: Page) => page.getByRole('region', { name: 'Controlled' });
	const toggle = (page: Page) =>
		controlled(page).getByRole('button', { name: /^(Show|Hide) tooltip$/ });
	const content = (page: Page) => page.locator('[data-slot="tooltip-content"]');

	async function show(page: Page) {
		await reveal(controlled(page));
		await toggle(page).click();
		const shownTip = tip(page, 'Edit the snapshot name');
		await expect(shownTip).toBeVisible();
		await waitForStillPage(page);
		return shownTip;
	}

	test('closing fades it out over several frames', { tag: '@motion' }, async ({ page }) => {
		const shownTip = await show(page);
		const recorded = await record(shownTip, shown, () => click(toggle(page)), 400);
		expectFadeOut(recorded.map((frame) => frame.value));
	});

	test(
		'opening it again while it closes turns the same tooltip around from where it got',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			await show(page);
			await expectTurnaround(
				content(page),
				() => click(toggle(page)),
				() => click(toggle(page))
			);
			await expect(tip(page, 'Edit the snapshot name')).toBeVisible();
		}
	);

	test(
		'while it closes, a press on it reaches the page under it',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const shownTip = await show(page);
			const at = center(await visibleBox(shownTip));
			await expectPressThrough(shownTip, at, () => click(toggle(page)));
		}
	);

	test('an endless animation inside does not keep it open', async ({ page }) => {
		const shownTip = await show(page);
		await spin(shownTip);
		await toggle(page).click();
		await expect(content(page)).toBeHidden();
	});

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('it hides at once', { tag: '@motion' }, async ({ page }) => {
			const shownTip = await show(page);
			const node = await shownTip.elementHandle();
			await click(toggle(page));
			await frames(page, 2);
			expect(await node.evaluate(shown), 'hidden two frames after the close').toBe(0);
		});
	});
});
