import { modifiers } from '@paltaio/ui-tokens/appearance';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass, stretchDurations, waitForStillPage } from './animation.js';
import { axeViolations } from './axe.js';
import { expectFieldRing } from './controls.js';
import { focusedName, literal } from './dom.js';
import { openForced, probe } from './forced-colors.js';
import { blur, example, open, pageFits } from './gallery.js';
import { center, rect, sameBox, type Point } from './geometry.js';
import {
	between,
	click,
	expectFalling,
	expectNoJump,
	expectRising,
	record,
	type Frame
} from './motion.js';
import { viewport } from './overlay.js';
import { Finger, hitAt } from './pointer.js';
import { pixels } from './tokens.js';

const titles = [
	'Root',
	'Pages',
	'Loading',
	'Fit',
	'Focus after run',
	'Inside a dialog',
	'Right to left'
] as const;

/** The examples that hold a palette, each opened from its Trigger. */
const palettes = titles.filter((title) => title !== 'Inside a dialog');

const palette = (page: Page) => page.getByRole('dialog', { name: 'Command palette', exact: true });
const inner = (dialog: Locator) => dialog.locator('[data-slot="command-palette"]');
const part = (
	dialog: Locator,
	name: 'field' | 'input' | 'crumbs' | 'list' | 'empty' | 'footer' | 'shortcut'
) => dialog.locator(`[data-slot="command-palette-${name}"]`);
const combobox = (dialog: Locator) => dialog.getByRole('combobox');

/** An option by its label. Its accessible name is the label, then the detail. */
const option = (dialog: Locator, label: string) =>
	dialog.getByRole('option', { name: new RegExp(`^${literal(label)}( |$)`) });

const trigger = (page: Page, title: string) =>
	example(page, title).getByRole('button', {
		name: title === 'Loading' ? 'Search files' : 'Search',
		exact: true
	});
/** The example's line under its Trigger that names the last item run. */
const log = (page: Page, title: string) => example(page, title).locator('p[role="status"]');

/** The label of the option the field names as its active descendant. */
const highlightedLabel = (dialog: Locator) =>
	combobox(dialog).evaluate((el) => {
		const id = el.getAttribute('aria-activedescendant');
		const target = id ? document.getElementById(id) : null;
		return target?.querySelector('.palta-list-option-text')?.textContent?.trim() ?? null;
	});

/** The rows shown outside the fallback group. */
const rankedRows = (dialog: Locator) =>
	dialog.getByRole('option').evaluateAll((rows) => {
		const fallback = (row: Element) => !!row.textContent?.trim().startsWith('Ask the agent');
		return rows.filter((row) => !fallback(row)).length;
	});

async function openFrom(page: Page, title: string) {
	await trigger(page, title).click();
	const dialog = palette(page);
	await expect(dialog).toBeVisible();
	await waitForStillPage(page);
	return dialog;
}

/** Presses Escape until the palette closes: it clears the query, pops each page, then closes. */
async function closePalette(page: Page) {
	const shown = page.locator('dialog[data-state="open"] [data-slot="command-palette"]');
	for (let i = 0; i < 8 && (await shown.count()) > 0; i++) await page.keyboard.press('Escape');
	await expect(palette(page)).toHaveCount(0);
}

/** Keeps every answer of the Loading example's `load` pending until its call is aborted. */
const hold = (page: Page) =>
	example(page, 'Loading').getByRole('checkbox', { name: 'Hold answers' }).check();

test.beforeEach(async ({ page }) => {
	await open(page, '/command-palette');
});

test.describe('pointer', () => {
	test('a mouse over a row highlights it and the footer names what Enter does there, and a click opens a page or runs a row', async ({
		page
	}) => {
		// Opened from the keyboard, so the mouse has not moved over the panel yet.
		await trigger(page, 'Root').focus();
		await page.keyboard.press('Enter');
		const dialog = palette(page);
		await expect(dialog).toBeVisible();
		await waitForStillPage(page);
		const footer = part(dialog, 'footer');
		await expect.poll(() => highlightedLabel(dialog)).toBe('Release checklist');

		const third = option(dialog, 'Onboarding redesign');
		await third.hover();
		await expect.poll(() => highlightedLabel(dialog)).toBe('Onboarding redesign');
		await expect(third).toHaveAttribute('aria-selected', 'true');
		await expect(footer).not.toContainText('Open');

		const model = option(dialog, 'Change model');
		await model.scrollIntoViewIfNeeded();
		await model.hover();
		await expect.poll(() => highlightedLabel(dialog)).toBe('Change model');
		await expect(footer, 'Enter opens the page of the row under the mouse').toContainText('Open');
		await expect(combobox(dialog)).toBeFocused();

		await model.click();
		await expect(combobox(dialog)).toHaveAccessibleName('Model');
		await option(dialog, 'Fast').click();
		await expect(dialog).toHaveCount(0);
		await expect(log(page, 'Root')).toHaveText('Ran Fast');
	});

	test('a press on a group heading or on the empty line leaves focus in the field', async ({
		page
	}) => {
		const dialog = await openFrom(page, 'Root');
		const field = combobox(dialog);
		await expect(field).toBeFocused();
		const pressAt = async (what: string, at: Point) => {
			await page.mouse.click(at.x, at.y);
			await expect(field, what).toBeFocused();
			await expect(dialog, what).toBeVisible();
		};

		const heading = dialog.locator('.palta-list-label', { hasText: 'Pinned' });
		await pressAt('a group heading', center(await rect(heading)));
		await field.fill('zzz');
		const empty = part(dialog, 'empty');
		await expect(empty).toBeVisible();
		await pressAt('the empty line', center(await rect(empty)));
	});
});

// The touch project is Chromium's: Playwright emulates touch and a coarse pointer only there, and
// `Finger` drives touch through the Chromium DevTools protocol.
test.describe('on a phone', { tag: '@touch' }, () => {
	async function tapOpen(page: Page, title: string) {
		await trigger(page, title).tap();
		const dialog = palette(page);
		await expect(dialog).toBeVisible();
		await waitForStillPage(page);
		return dialog;
	}

	test('the panel fills the screen with the field at the top, and neither it nor the Trigger shows key caps or a footer', async ({
		page
	}) => {
		const opener = trigger(page, 'Root');
		await expect(opener.locator('.palta-input-end')).toBeHidden();
		const pads = await opener.evaluate((el) => {
			const s = getComputedStyle(el);
			return { start: s.paddingInlineStart, end: s.paddingInlineEnd };
		});
		expect(pads.end, "the Trigger's end padding with no key caps").toBe(pads.start);

		const dialog = await tapOpen(page, 'Root');
		const vp = await viewport(page);
		const panel = await rect(dialog);
		expect(
			sameBox(panel, { x: 0, y: 0, width: vp.width, height: vp.height }, 0.5),
			`the panel ${JSON.stringify(panel)} covers the ${vp.width}x${vp.height} viewport`
		).toBe(true);
		expect((await rect(part(dialog, 'field'))).y, 'the field row at the top').toBeCloseTo(0, 0);
		await expect(part(dialog, 'input')).toHaveCSS('font-size', '16px');
		await expect(part(dialog, 'footer').filter({ visible: true })).toHaveCount(0);
		await expect(part(dialog, 'shortcut').filter({ visible: true })).toHaveCount(0);
	});

	test('a tap on a row runs that row', async ({ page }) => {
		const dialog = await tapOpen(page, 'Root');
		await expect.poll(() => highlightedLabel(dialog)).toBe('Release checklist');
		await option(dialog, 'Onboarding redesign').tap();
		await expect(dialog).toHaveCount(0);
		await expect(log(page, 'Root')).toHaveText('Ran Onboarding redesign');
	});

	test('the back button closes the palette on the root', async ({ page }) => {
		const dialog = await tapOpen(page, 'Root');
		await dialog.getByRole('button', { name: 'Back', exact: true }).tap();
		await expect(dialog).toHaveCount(0);
	});

	test('a finger moving over the rows leaves the highlight where it was', async ({ page }) => {
		const dialog = await tapOpen(page, 'Root');
		await expect.poll(() => highlightedLabel(dialog)).toBe('Release checklist');
		const from = center(await rect(option(dialog, 'Fix login redirect')));
		const finger = await Finger.on(page);
		await finger.drag(from, { x: from.x, y: from.y - 120 });
		await frames(page, 5);
		expect(await highlightedLabel(dialog)).toBe('Release checklist');
		await expect(dialog).toBeVisible();
	});

	test('a tap 5px below the Trigger, in its 44px band, opens the palette', async ({ page }) => {
		const opener = trigger(page, 'Root');
		await opener.scrollIntoViewIfNeeded();
		const b = await rect(opener);
		const p = { x: b.x + b.width / 2, y: b.y + b.height + 5 };
		expect(await hitAt(opener, p)).toBe(true);
		await page.touchscreen.tap(p.x, p.y);
		await expect(palette(page)).toBeVisible();
	});

	test('the back and clear buttons take 44px areas inside the field row, which leave the input its whole box', async ({
		page
	}) => {
		const dialog = await tapOpen(page, 'Root');
		await page.keyboard.type('a');
		const back = dialog.getByRole('button', { name: 'Back', exact: true });
		const clear = dialog.getByRole('button', { name: 'Clear', exact: true });
		await expect(clear).toBeVisible();
		const input = part(dialog, 'input');
		const [b, c, i, row] = await Promise.all([
			rect(back),
			rect(clear),
			rect(input),
			rect(part(dialog, 'field'))
		]);
		const bm = center(b);
		const cm = center(c);
		const reach: [Locator, string, Point][] = [
			[back, 'back, 5px above', { x: bm.x, y: b.y - 5 }],
			[back, 'back, 5px below', { x: bm.x, y: b.y + b.height + 5 }],
			[back, 'back, 5px before its start', { x: b.x - 5, y: bm.y }],
			[clear, 'clear, 7px above', { x: cm.x, y: c.y - 7 }],
			[clear, 'clear, 7px below', { x: cm.x, y: c.y + c.height + 7 }],
			[clear, 'clear, 7px past its end', { x: c.x + c.width + 7, y: cm.y }],
			[input, "1px inside the input's start edge", { x: i.x + 1, y: i.y + i.height / 2 }],
			[input, "1px inside the input's end edge", { x: i.x + i.width - 1, y: i.y + i.height / 2 }]
		];
		for (const [target, what, p] of reach) expect(await hitAt(target, p), what).toBe(true);
		for (const [target, x, what] of [
			[back, bm.x, 'back'],
			[clear, cm.x, 'clear']
		] as const) {
			const below = { x, y: row.y + row.height + 1 };
			expect(await hitAt(target, below), `${what}, 1px below the field row`).toBe(false);
		}
	});

	test('with a page pushed, the first crumb keeps its area 8px below it inside the crumb row, clear of the field row and the first row', async ({
		page
	}) => {
		const dialog = await tapOpen(page, 'Pages');
		await option(dialog, 'Session').tap();
		await expect(combobox(dialog)).toHaveAccessibleName('Session');
		const crumbs = part(dialog, 'crumbs');
		const crumb = crumbs.getByRole('button', { name: 'Search', exact: true });
		await expect(crumb).toBeVisible();
		await waitForStillPage(page);
		const c = await rect(crumb);
		const trail = await rect(crumbs);
		const x = center(c).x;
		const pad = await pixels(page, '--palta-space-2');
		const under = trail.y + trail.height - (c.y + c.height);
		expect(under, "the crumb row's space under the crumb").toBeGreaterThanOrEqual(pad - 0.5);
		const low = { x, y: c.y + c.height + 6 };
		expect(await hitAt(crumb, low), "6px under the crumb, in the crumb's area").toBe(true);
		const first = dialog.getByRole('option').first();
		const r = await rect(first);
		expect(
			await hitAt(first, { x, y: r.y + 1 }),
			"1px inside the first row's top edge, under the crumb"
		).toBe(true);
		const row = await rect(part(dialog, 'field'));
		expect(
			await hitAt(crumb, { x, y: row.y + row.height - 1 }),
			"1px inside the field row's bottom edge"
		).toBe(false);
	});
});

test(
	'the field holds still while typing "a", "ab", "abz", and across a push and a pop, in a fixed and a fit height',
	{ tag: '@motion' },
	async ({ page }) => {
		for (const title of ['Root', 'Fit']) {
			const dialog = await openFrom(page, title);
			const input = part(dialog, 'input');
			const top = (el: Element) => el.getBoundingClientRect().top;
			const typing = await record(
				input,
				top,
				async () => {
					for (const key of 'abz') {
						await page.keyboard.type(key);
						await frames(page, 3);
					}
					await expect(input).toHaveValue('abz');
				},
				300
			);
			await page.keyboard.press('Escape');
			await expect(input).toHaveValue('');
			const paging = await record(
				input,
				top,
				async () => {
					await option(dialog, 'Change model').click();
					await expect(combobox(dialog)).toHaveAccessibleName('Model');
					await frames(page, 3);
					await page.keyboard.press('Backspace');
					await expect(combobox(dialog)).toHaveAccessibleName('Search');
				},
				300
			);
			for (const [what, values] of [
				['typing', typing],
				['a push and a pop', paging]
			] as const) {
				const rest = values[0].value;
				const moved = values
					.filter((frame) => Math.abs(frame.value - rest) > 0.5)
					.map((frame) => `${Math.round(frame.t)}ms: ${Math.round(frame.value - rest)}px`);
				expect(moved, `${title}: frames where the field moved, ${what}`).toEqual([]);
			}
			await closePalette(page);
		}
	}
);

test.describe('height', () => {
	/** The panel's height with no ranked rows, three, and fifty or more. */
	async function heights(page: Page, title: string) {
		const dialog = await openFrom(page, title);
		const out: Record<string, number> = {};
		for (const [query, rows] of [
			['zzz', 0],
			['payments', 3],
			['session', 50]
		] as const) {
			await combobox(dialog).fill(query);
			if (rows === 50) {
				await expect.poll(() => rankedRows(dialog), query).toBeGreaterThanOrEqual(rows);
			} else {
				await expect.poll(() => rankedRows(dialog), query).toBe(rows);
			}
			await waitForStillPage(page);
			out[query] = (await rect(dialog)).height;
		}
		return out;
	}

	/**
	 * The fixed panel's height: the field row, 20rem of rows and the 36px footer, capped at the
	 * viewport's height less 14vh and `--palta-space-8`.
	 */
	async function fixedHeight(page: Page) {
		const row = await pixels(page, '--palta-space-12');
		const rows = await pixels(page, '20rem');
		const margin = await pixels(page, '--palta-space-8');
		const { height } = await viewport(page);
		return Math.min(row + rows + 36, height - 0.14 * height - margin);
	}

	test('in a fixed height the panel is the field row, 20rem of rows and the footer tall for no rows, three rows and fifty, and the viewport caps it', async ({
		page
	}) => {
		const h = await heights(page, 'Root');
		const want = await fixedHeight(page);
		for (const [what, height] of [
			['no rows', h.zzz],
			['three rows', h.payments],
			['fifty rows', h.session]
		] as const) {
			const off = Math.abs(height - want);
			expect(off, `${what}: ${height}px, want ${want}px`).toBeLessThanOrEqual(1);
		}

		await page.setViewportSize({ width: 1280, height: 480 });
		await waitForStillPage(page);
		const capped = await fixedHeight(page);
		expect(capped, 'the cap is below the full height').toBeLessThan(want - 10);
		const panel = (await rect(palette(page))).height;
		const over = Math.abs(panel - capped);
		expect(over, `capped: ${panel}px, want ${capped}px`).toBeLessThanOrEqual(1);
	});

	test('in a fit height the panel is shorter for three rows than for fifty', async ({ page }) => {
		const h = await heights(page, 'Fit');
		expect(h.payments).toBeLessThan(h.session - 1);
	});
});

interface BusyLook {
	busy: boolean;
	/** The field row's `::after` paints a line other than the row's own bottom line. */
	line: boolean;
	image: string;
	position: string;
}

/** The busy state of the open palette and its field row's line, for `record`. */
const busyLook = (): BusyLook => {
	const none = { busy: false, line: false, image: 'none', position: '' };
	const inner = document.querySelector('dialog[open] [data-slot="command-palette"]');
	if (!inner) return none;
	const busy = inner.hasAttribute('data-busy');
	const row = inner.querySelector('[data-slot="command-palette-field"]');
	if (!row) return { ...none, busy };
	const after = getComputedStyle(row, '::after');
	const bottom = getComputedStyle(row).borderBottomColor;
	const color = after.backgroundColor;
	const clear = color === 'transparent' || /^rgba\(.*,\s*0\)$|\/\s*0%?\s*\)$/.test(color);
	const line =
		after.content !== 'none' &&
		after.display !== 'none' &&
		after.visibility !== 'hidden' &&
		Number(after.opacity) > 0.01 &&
		(after.backgroundImage !== 'none' || (!clear && color !== bottom));
	return { busy, line, image: after.backgroundImage, position: after.backgroundPosition };
};

/** Records the Loading example from a click on its Trigger, with `t` from the first busy frame. */
async function recordLoading(page: Page) {
	const recorded = await record(
		page.locator('body'),
		busyLook,
		() => click(trigger(page, 'Loading')),
		1500
	);
	const start = recorded.find((frame) => frame.value.busy);
	if (!start) throw new Error('the palette never showed it was busy');
	return recorded
		.filter((frame) => frame.t >= start.t)
		.map((frame) => ({ ...frame, t: frame.t - start.t }));
}

const at = (values: Frame<BusyLook>[]) => values.map((frame) => `${Math.round(frame.t)}ms`);

test.describe('busy line', () => {
	test(
		'with a load held open there is no busy line at 600 ms and there is one at 1000 ms',
		{ tag: '@motion' },
		async ({ page }) => {
			await hold(page);
			const values = await recordLoading(page);
			const early = values.filter((frame) => frame.t < 600);
			const late = values.filter((frame) => frame.t >= 1000);
			expect(early.length, 'frames before 600 ms').toBeGreaterThan(5);
			expect(late.length, 'frames after 1000 ms').toBeGreaterThan(5);
			const lit = at(early.filter((frame) => frame.value.line));
			expect(lit, 'early frames with the line').toEqual([]);
			const unlit = at(late.filter((frame) => !frame.value.busy || !frame.value.line));
			expect(unlit, 'late frames without the line').toEqual([]);
		}
	);

	test(
		'a load that answers in 200 ms never shows the busy line',
		{ tag: '@motion' },
		async ({ page }) => {
			const delay = example(page, 'Loading').getByRole('slider', { name: 'Delay' });
			await delay.fill('200');
			await expect(delay).toHaveValue('200');
			const values = await recordLoading(page);
			const ended = values.find((frame) => !frame.value.busy);
			expect(ended, 'the load ended').toBeDefined();
			expect(ended!.t, 'the load ended within 600 ms').toBeLessThan(600);
			expect(at(values.filter((frame) => frame.value.line)), 'frames with the line').toEqual([]);
		}
	);
});

/** The first row of the palette's list, where it sits and how much of it shows. */
interface Entering {
	id: string;
	x: number;
	opacity: number;
}

const firstRow = (panel: Element): Entering | null => {
	const row = panel.querySelector('[role="option"]');
	if (!row) return null;
	let opacity = 1;
	for (let n: Element | null = row; n && n !== panel; n = n.parentElement) {
		opacity *= Number(getComputedStyle(n).opacity);
	}
	return { id: row.id, x: row.getBoundingClientRect().left, opacity };
};

/** The frames of the list that `act` brings in: those whose first row is another one. */
async function entering(dialog: Locator, act: () => Promise<unknown>, settleMs: number) {
	const before = await dialog.evaluate(firstRow);
	const recorded = await record(dialog, firstRow, act, settleMs);
	return recorded.filter(
		(frame): frame is Frame<Entering> => frame.value !== null && frame.value.id !== before?.id
	);
}

/** The steepest slope of the cubic Bezier easing in `token`, as a multiple of linear speed. */
async function steepestSlope(page: Page, token: string) {
	const value = await page.evaluate(
		(name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
		token
	);
	const match = value.match(/^cubic-bezier\(([^)]+)\)$/);
	if (!match) throw new Error(`${token} is not a cubic-bezier(): ${value}`);
	const [x1, y1, x2, y2] = match[1].split(',').map(Number);
	const at = (a: number, b: number, t: number) =>
		3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
	let steepest = 0;
	let [x0, y0] = [0, 0];
	for (let i = 1; i <= 10_000; i++) {
		const [x, y] = [at(x1, x2, i / 10_000), at(y1, y2, i / 10_000)];
		if (x - x0 > 1e-9) steepest = Math.max(steepest, (y - y0) / (x - x0));
		[x0, y0] = [x, y];
	}
	return steepest;
}

/**
 * Fails on a frame that moves further from the frame before than a motion over `distance` in `ms`
 * can on an easing whose steepest slope is `slope`, with half again as much room: a jump.
 */
function expectEased(
	values: number[],
	times: number[],
	{ distance, ms, slope }: { distance: number; ms: number; slope: number },
	what: string
) {
	for (let i = 1; i < values.length; i++) {
		const span = Math.abs(distance);
		const reach = (span * slope * 1.5 * (times[i] - times[i - 1])) / ms + span * 0.02;
		const step = Math.abs(values[i] - values[i - 1]);
		expect(step, `${what}: frame ${i} steps`).toBeLessThanOrEqual(reach);
	}
}

/**
 * Fails unless the new list starts offset toward `sign` (1 for the right, -1 for the left) and
 * nearly transparent, and moves to its place and fades in on `--palta-ease-enter` over 1200 ms,
 * with no jump and no restart.
 */
async function expectEnters(
	dialog: Locator,
	act: () => Promise<unknown>,
	sign: 1 | -1,
	what: string
) {
	const page = dialog.page();
	const slope = await steepestSlope(page, '--palta-ease-enter');
	const from = await pixels(page, '--palta-space-2');
	const values = await entering(dialog, act, 1500);
	expect(values.length, `${what}: frames of the new list`).toBeGreaterThan(10);
	const rest = values.at(-1)!.value;
	const offsets = values.map((frame) => (frame.value.x - rest.x) * sign);
	const shown = values.map((frame) => frame.value.opacity * 100);
	const times = values.map((frame) => frame.t);
	expect(offsets[0], `${what}: the first frame sits toward where it comes from`).toBeGreaterThan(3);
	expect(shown[0], `${what}: the first frame is faint`).toBeLessThan(60);
	expect(shown.at(-1), `${what}: shown at the end`).toBeGreaterThan(99);
	expectFalling(offsets);
	expectRising(shown);
	expectEased(offsets, times, { distance: from, ms: 1200, slope }, `${what}, offset`);
	expectEased(shown, times, { distance: 100, ms: 1200, slope }, `${what}, opacity`);
	expect(between(offsets, 0, from, 0.5).length, `${what}: frames in mid-motion`).toBeGreaterThan(3);
}

test.describe('page motion', () => {
	test(
		'a push slides the new list in from the end and a pop from the start, fading in, mirrored right to left',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1200);
			for (const [title, item, sign] of [
				['Pages', 'Session', 1],
				['Right to left', 'Change model', -1]
			] as const) {
				const dialog = await openFrom(page, title);
				if (title === 'Right to left') {
					await expect(dialog).toHaveCSS('direction', 'rtl');
				}
				const row = option(dialog, item);
				await row.scrollIntoViewIfNeeded();
				await expectEnters(dialog, () => click(row), sign, `${title}, a push`);
				const crumb = part(dialog, 'crumbs').getByRole('button', { name: 'Search', exact: true });
				await expectEnters(dialog, () => click(crumb), sign === 1 ? -1 : 1, `${title}, a pop`);
				await closePalette(page);
			}
		}
	);
});

test.describe('reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test(
		'a push shows the new list in place and whole from its first frame',
		{ tag: '@motion' },
		async ({ page }) => {
			// The duration tokens are 0 ms under reduced motion. A page that sets its own durations
			// keeps them, and the list still must not move.
			await stretchDurations(page, 600);
			const dialog = await openFrom(page, 'Pages');
			const values = await entering(dialog, () => click(option(dialog, 'Session')), 400);
			expect(values.length, 'frames of the new list').toBeGreaterThan(5);
			const rest = values.at(-1)!.value;
			const moving = values
				.filter((frame) => Math.abs(frame.value.x - rest.x) > 0.5 || frame.value.opacity < 0.99)
				.map((frame) => `${Math.round(frame.t)}ms`);
			expect(moving, 'frames off its place or faded').toEqual([]);
		}
	);

	test(
		'the busy line is a still line after the same delay',
		{ tag: '@motion' },
		async ({ page }) => {
			await hold(page);
			const values = await recordLoading(page);
			const early = values.filter((frame) => frame.t < 600);
			const late = values.filter((frame) => frame.t >= 1000);
			expect(late.length, 'frames after 1000 ms').toBeGreaterThan(5);
			const lit = at(early.filter((frame) => frame.value.line));
			expect(lit, 'early frames with the line').toEqual([]);
			const unlit = at(late.filter((frame) => !frame.value.line));
			expect(unlit, 'late frames without the line').toEqual([]);
			const images = new Set(late.map((frame) => frame.value.image));
			expect([...images], 'no gradient').toEqual(['none']);
			const positions = new Set(late.map((frame) => frame.value.position));
			expect(positions.size, 'one position in every late frame').toBe(1);
		}
	);
});

interface PanelLook {
	shown: number;
	y: number;
	/** The ids of the rows, in order. */
	rows: string;
}

/** How the palette's dialog shows, for `record`. */
const panelLook = (): PanelLook => {
	const dialog = document.querySelector('dialog [data-slot="command-palette"]')?.closest('dialog');
	if (!dialog || !dialog.open || !dialog.checkVisibility({ visibilityProperty: true })) {
		return { shown: 0, y: 0, rows: '' };
	}
	return {
		shown: Number(getComputedStyle(dialog).opacity) * 100,
		y: dialog.getBoundingClientRect().y,
		rows: [...dialog.querySelectorAll('[role="option"]')].map((row) => row.id).join(' ')
	};
};

const changed = (values: Frame<PanelLook>[], rows: string) =>
	values.filter((frame) => frame.value.rows !== rows).map((frame) => `${Math.round(frame.t)}ms`);

/**
 * Gives every dialog a linear easing through the custom property its `easing` prop sets, as the
 * Dialog page's "600 ms, linear" example does, so each frame shows its share of the motion.
 */
const linearDialogs = (page: Page) =>
	page.addStyleTag({ content: '.palta-dialog-content { --palta-dialog-easing: linear; }' });

test.describe('open and close', () => {
	test(
		'opening fades and lifts the panel in over several frames, with every row there from the first frame',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 600);
			await linearDialogs(page);
			const recorded = await record(
				page.locator('body'),
				panelLook,
				() => click(trigger(page, 'Root')),
				900,
				{ stepped: true }
			);
			const shown = recorded.filter((frame) => frame.value.shown > 0);
			expect(shown.length, 'frames shown').toBeGreaterThan(10);
			const rest = shown.at(-1)!.value;
			expect(rest.shown, 'shown at the end').toBeGreaterThan(99);
			expect(rest.rows, 'rows at the end').not.toBe('');
			expect(shown[0].value.shown, 'the first frame').toBeLessThan(20);
			expect(changed(shown, rest.rows), 'frames with other rows than at rest').toEqual([]);
			const times = shown.map((frame) => frame.t);
			const opacity = shown.map((frame) => frame.value.shown);
			const top = shown.map((frame) => frame.value.y);
			expectRising(opacity);
			expectFalling(top);
			expectNoJump(opacity, times, 100, 600, 'opacity');
			expectNoJump(top, times, 6, 600, 'top');
			expect(between(opacity, 0, 100).length, 'frames between').toBeGreaterThan(3);
		}
	);

	test(
		'closing after a run fades the panel out over several frames, showing the rows it ran from until it is gone',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 600);
			const dialog = await openFrom(page, 'Root');
			await combobox(dialog).fill('payments');
			await expect.poll(() => rankedRows(dialog)).toBe(3);
			await waitForStillPage(page);
			const recorded = await record(
				page.locator('body'),
				panelLook,
				() => click(option(dialog, 'Payments API')),
				900,
				{ stepped: true }
			);
			const before = recorded[0].value;
			expect(before.shown, 'shown before the run').toBeGreaterThan(99);
			expect(recorded.at(-1)!.value.shown, 'gone at the end').toBe(0);
			const shown = recorded.filter((frame) => frame.value.shown > 0);
			const other = changed(shown, before.rows);
			expect(other, 'frames with other rows than the ones run from').toEqual([]);
			const times = shown.map((frame) => frame.t);
			const opacity = shown.map((frame) => frame.value.shown);
			expectFalling(opacity);
			expectNoJump(opacity, times, 100, 600, 'opacity');
			expect(between(opacity, 0, 100).length, 'frames between').toBeGreaterThan(3);
			await expect(log(page, 'Root')).toHaveText('Ran Payments API');
		}
	);
});

test('"Edit notes" leaves focus in Notes once the exit ends, whether the shortcut or the Trigger opened the palette', async ({
	page
}) => {
	const notes = example(page, 'Focus after run').getByRole('textbox', { name: 'Notes' });
	const dialog = palette(page);

	await blur(page);
	await page.keyboard.press('ControlOrMeta+j');
	await expect(dialog).toBeVisible();
	await page.keyboard.type('edit');
	await expect.poll(() => highlightedLabel(dialog)).toBe('Edit notes');
	await page.keyboard.press('Enter');
	await expect(dialog).toHaveCount(0);
	await expect(notes, 'opened with the shortcut').toBeFocused();
	await frames(page, 5);
	await expect(notes, 'a few frames later').toBeFocused();

	await blur(page);
	await trigger(page, 'Focus after run').click();
	await expect(dialog).toBeVisible();
	await option(dialog, 'Edit notes').click();
	await expect(dialog).toHaveCount(0);
	await expect(notes, 'opened from the Trigger').toBeFocused();
	await frames(page, 5);
	await expect(notes, 'a few frames later').toBeFocused();
});

/** The background color of the element's `::after`, where the busy line is drawn. */
const lineColor = (el: Element) => getComputedStyle(el, '::after').backgroundColor;

test.describe('forced colors', () => {
	test('after 1000 ms of a held load the busy line is Highlight', async ({ page }) => {
		await openForced(page, '/command-palette');
		await hold(page);
		const dialog = await openFrom(page, 'Loading');
		await expect(inner(dialog)).toHaveAttribute('data-busy');
		await pass(page, 1000);
		const line = await part(dialog, 'field').evaluate(lineColor);
		const highlight = 'forced-color-adjust: none; background-color: Highlight';
		expect(line).toBe((await probe(page, highlight)).backgroundColor);
	});

	test('the field row and the footer are parted from the list by 1px CanvasText borders', async ({
		page
	}) => {
		await openForced(page, '/command-palette');
		const dialog = await openFrom(page, 'Root');
		const line = `solid 1px ${(await probe(page, 'color: CanvasText')).color}`;
		const edge = (loc: Locator, side: 'top' | 'bottom') =>
			loc.evaluate((el, side) => {
				const s = getComputedStyle(el);
				const value = (key: string) => s.getPropertyValue(`border-${side}-${key}`);
				return `${value('style')} ${value('width')} ${value('color')}`;
			}, side);
		const field = await edge(part(dialog, 'field'), 'bottom');
		const footer = await edge(part(dialog, 'footer'), 'top');
		expect({ field, footer }).toEqual({ field: line, footer: line });
	});
});

/** How far an ancestor's overflow cuts off the element's outline, or null when none does. */
const ringCut = (loc: Locator) =>
	loc.evaluate((el) => {
		const s = getComputedStyle(el);
		const out = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
		const b = el.getBoundingClientRect();
		const ring = {
			left: b.left - out,
			top: b.top - out,
			right: b.right + out,
			bottom: b.bottom + out
		};
		for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
			const clip = getComputedStyle(n);
			if (clip.overflowX === 'visible' && clip.overflowY === 'visible') continue;
			const box = n.getBoundingClientRect();
			const left = box.left + n.clientLeft;
			const top = box.top + n.clientTop;
			const past = {
				start: left - ring.left,
				end: ring.right - (left + n.clientWidth),
				top: top - ring.top,
				bottom: ring.bottom - (top + n.clientHeight)
			};
			const sides: string[] = [];
			for (const [side, by] of Object.entries(past)) {
				if (by > 0.5) sides.push(`${Math.round(by * 10) / 10}px ${side}`);
			}
			if (sides.length > 0) {
				return `${n.localName}[${n.getAttribute('data-slot') ?? ''}] cuts ${sides.join(', ')}`;
			}
		}
		return null;
	});

test('in the open panel Tab goes from the field to the clear button and the crumbs, each with the one ring uncut, and the field row draws none', async ({
	page
}) => {
	const dialog = await openFrom(page, 'Pages');
	const field = combobox(dialog);
	await option(dialog, 'Session').click();
	await expect(field).toHaveAccessibleName('Session');
	await option(dialog, 'Settings').click();
	await expect(field).toHaveAccessibleName('Settings');
	await page.keyboard.type('x');

	const stops: string[] = [];
	for (let i = 0; i < 3; i++) {
		await page.keyboard.press('Tab');
		const name = await focusedName(page);
		stops.push(name);
		const focused = page.locator(':focus');
		await expectFieldRing(page, focused, 'focus');
		expect(await ringCut(focused), `${name}: ring cut off`).toBeNull();
	}
	expect(stops).toEqual(['Clear', 'Search', 'Session']);

	await page.keyboard.press('Tab');
	await expect(field).toBeFocused();
	const drawn = await field.evaluate((el) => {
		const row = el.closest('[data-slot="command-palette-field"]');
		if (!row) throw new Error('the field is outside its row');
		const around = getComputedStyle(row);
		return { outline: around.outlineStyle, shadow: around.boxShadow };
	});
	expect(drawn, 'the field row').toEqual({ outline: 'none', shadow: 'none' });
});

/**
 * The palette's parts, rows and details that are wider than their box. A part that clips its own
 * overflow, as a detail cut with an ellipsis does, is left out; the panel is always measured.
 */
const overflowing = (dialog: Locator) =>
	dialog.evaluate((panel) => {
		const parts = panel.querySelectorAll<HTMLElement>(
			'[data-slot^="command-palette"], [role="option"], .palta-list-option-detail'
		);
		const out: string[] = [];
		for (const el of [panel as HTMLElement, ...parts]) {
			const s = getComputedStyle(el);
			if (s.display === 'none' || el.clientWidth === 0) continue;
			if (el !== panel && (s.overflowX === 'hidden' || s.overflowX === 'clip')) continue;
			if (el.scrollWidth > el.clientWidth + 1) {
				const name = el.getAttribute('data-slot') ?? el.className;
				out.push(`${name}: ${el.scrollWidth} in ${el.clientWidth}`);
			}
		}
		return out;
	});

test.describe('at 390px wide', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('a row with its detail on a second line keeps space-2 above the label and below the detail', async ({
		page
	}) => {
		const dialog = await openFrom(page, 'Root');
		const pad = await pixels(page, '--palta-space-2');
		const row = option(dialog, 'Release checklist');
		const [r, label, detail] = await Promise.all([
			rect(row),
			rect(row.locator('.palta-list-option-text')),
			rect(row.locator('.palta-list-option-detail'))
		]);
		const second = detail.y - (label.y + label.height);
		expect(second, 'the detail on a line under the label').toBeGreaterThanOrEqual(-0.5);
		expect(label.y - r.y, 'space above the label').toBeGreaterThanOrEqual(pad - 0.5);
		const below = r.y + r.height - (detail.y + detail.height);
		expect(below, 'space below the detail').toBeGreaterThanOrEqual(pad - 0.5);
	});

	test('nothing overflows sideways on the page or in the open panel of any example', async ({
		page
	}) => {
		expect(await pageFits(page), 'the page, closed').toBe(true);
		for (const title of palettes) {
			const dialog = await openFrom(page, title);
			if (title === 'Pages') {
				for (const name of ['Session', 'Settings', 'Notifications']) {
					await option(dialog, name).click();
					await expect(combobox(dialog)).toHaveAccessibleName(name);
				}
				await waitForStillPage(page);
			}
			if (title === 'Loading') await expect(option(dialog, 'install-guide.md')).toBeVisible();
			const panel = await rect(dialog);
			expect(panel.x, `${title}: the panel's start`).toBeGreaterThanOrEqual(-0.5);
			expect(panel.x + panel.width, `${title}: the panel's end`).toBeLessThanOrEqual(390.5);
			expect(await overflowing(dialog), title).toEqual([]);
			await closePalette(page);
		}
		expect(await pageFits(page), 'the page, after every palette').toBe(true);
	});
});

for (const theme of modifiers.theme.contexts) {
	test(`every example has no axe violations in ${theme}: closed, and open on the root, on a page, with no results and loading`, async ({
		page
	}) => {
		test.setTimeout(120_000);
		await open(page, '/command-palette', { theme });
		for (const title of titles) {
			expect(await axeViolations(page, example(page, title)), `${title}, closed`).toEqual([]);
		}
		const check = async (what: string) => {
			await waitForStillPage(page);
			expect(await axeViolations(page, palette(page)), what).toEqual([]);
		};

		let dialog = await openFrom(page, 'Root');
		await check('Root, on the root');
		await combobox(dialog).fill('zzz');
		await expect(part(dialog, 'empty')).toBeVisible();
		await check('Root, no results');
		await closePalette(page);

		dialog = await openFrom(page, 'Pages');
		await option(dialog, 'Theme').click();
		await expect(combobox(dialog)).toHaveAccessibleName('Theme');
		await check('Pages, on Theme');
		await closePalette(page);

		await hold(page);
		dialog = await openFrom(page, 'Loading');
		await expect(inner(dialog)).toHaveAttribute('data-busy');
		await check('Loading, loading');
		await closePalette(page);

		for (const title of ['Fit', 'Focus after run', 'Right to left']) {
			await openFrom(page, title);
			await check(`${title}, on the root`);
			await closePalette(page);
		}
	});
}
