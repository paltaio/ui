import { expect, test, type Locator, type Page } from '@playwright/test';
import { open } from './gallery.js';
import { center, line, rect, type Point } from './geometry.js';
import { between, click, expectFalling, expectRising, record, type Frame } from './motion.js';
import { Finger } from './pointer.js';
import {
	away,
	button,
	content,
	deckTokens,
	dismiss,
	expectCollapsed,
	expectExpanded,
	expectInsideTop,
	expectNoJump,
	expectTopHolds,
	idIn,
	idOf,
	lastStopBefore,
	maxStep,
	openIn,
	openTitles,
	raiseThree,
	restOnList,
	settle,
	stack,
	toast,
	toasts,
	track,
	trigger,
	warningTitle,
	type Look
} from './toast.js';
import { pixels } from './tokens.js';

/**
 * The share of its own speed every toast motion runs at while a test records: a twentieth, so a
 * frame the machine drops moves a toast a twentieth as far and a snap still shows as one. Times
 * in the checks are motion times: real milliseconds times the rate.
 */
const rate = 0.05;

/** Long enough for a slowed arrival, eviction or close, with room for a loaded machine. */
const slowSettle = 40_000;

/** Records every toast while `act` runs and for `settleMs` after it. */
const film = (page: Page, act: () => Promise<unknown>, settleMs: number) =>
	record(page.locator('body'), stack, act, settleMs);

/** The animation milliseconds from frame `a` to frame `b`. */
const span = (a: { t: number }, b: { t: number }) => (b.t - a.t) * rate;

/** The frames in which a toast's box renders. */
const shownIn = (looks: Frame<Look[]>[], id: number) => track(looks, id).filter((l) => l.shown);

/** The id of the toast that is open in the last frame with this title. */
function lastId(looks: Frame<Look[]>[], title: string) {
	const look = looks.at(-1)?.value.find((l) => l.title === title && l.state === 'open');
	expect(look, `an open toast titled ${title} at the end`).toBeDefined();
	return look!.id;
}

/** Fails unless a toast's opacity is strictly between 5% and 95% in at least two frames. */
function expectMiddleOpacity(looks: { opacity: number }[], what: string) {
	expect(
		between(
			looks.map((l) => l.opacity * 100),
			4,
			96
		).length,
		`frames with ${what} part way faded`
	).toBeGreaterThanOrEqual(2);
}

/** How many times a toast's top changes by more than half a pixel from one frame to the next. */
const moves = (looks: { top: number }[]) =>
	looks.filter((l, i) => i > 0 && Math.abs(l.top - looks[i - 1].top) > 0.5).length;

/** Presses a close button where it is in this frame, while it may still be moving. */
async function pressMoving(target: Locator, browserName: string) {
	// Headless WebKit can draw no frame while Playwright delivers a click, so it gets one from script.
	if (browserName === 'webkit') return target.evaluate((el) => (el as HTMLElement).click());
	const c = center(await rect(target));
	await target.page().mouse.click(c.x, c.y);
}

/** The duration tokens the toasts' motions take their time from. */
const durations = [
	'--palta-duration-fast',
	'--palta-duration-quick',
	'--palta-duration-moderate',
	'--palta-duration-slow',
	'--palta-duration-toast'
];

/**
 * Stretches every toast motion to `1 / at` times its length, from its first frame: each duration
 * token on the root, the toaster's reduced-motion fade and the success countdown. A token that is
 * 0ms, as all are under reduced motion, stays 0ms. Repeated calls stretch from the page's own
 * values, not from the last stretch.
 */
const slow = (page: Page, { at = rate } = {}) =>
	page.evaluate(
		({ durations, factor }) => {
			// Computed times come back in seconds or milliseconds, such as `.4s`.
			const toMs = (value: string) =>
				value.trim().endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000;
			const w = window as Window & { __base?: Map<string, number> };
			const root = document.documentElement;
			const region = document.querySelector<HTMLElement>('[data-slot="toaster"]');
			if (!region) throw new Error('no toaster region');
			const base = (w.__base ??= new Map(
				[
					...durations.map((name) => [name, getComputedStyle(root).getPropertyValue(name)]),
					[
						'--palta-toast-fade-time',
						getComputedStyle(region).getPropertyValue('--palta-toast-fade-time')
					],
					['--palta-toast-duration', region.style.getPropertyValue('--palta-toast-duration')]
				].map(([name, value]) => [name, toMs(value)])
			));
			for (const name of durations) root.style.setProperty(name, `${base.get(name)! * factor}ms`);
			region.style.setProperty(
				'--palta-toast-fade-time',
				`${base.get('--palta-toast-fade-time')! * factor}ms`
			);
			region.style.setProperty(
				'--palta-toast-duration',
				`${base.get('--palta-toast-duration')! * factor}ms`
			);
		},
		{ durations, factor: 1 / at }
	);

/** How many times longer the motions a key press starts are held while Playwright delivers it. */
const hold = 1000;

/**
 * Presses a key with the motions it starts held nearly still until the press returns, then lets
 * them run at the stretch `slow` set. Headless WebKit can draw no frame for seconds on a loaded
 * machine while Playwright delivers a key, and a deck transition that ran on meanwhile would show
 * as one step. Call `slow` first.
 */
async function pressHeld(page: Page, key: string) {
	await page.evaluate((hold) => {
		const w = window as Window & { __before?: WeakSet<Animation>; __stretch?: Map<string, string> };
		w.__before = new WeakSet(document.getAnimations());
		const root = document.documentElement;
		const region = document.querySelector<HTMLElement>('[data-slot="toaster"]')!;
		w.__stretch = new Map();
		for (const el of [root, region]) {
			for (const name of [...el.style]) {
				if (!name.startsWith('--palta-duration') && name !== '--palta-toast-fade-time') continue;
				const value = el.style.getPropertyValue(name);
				w.__stretch.set(name, value);
				// `slow` writes these in milliseconds.
				el.style.setProperty(name, `${parseFloat(value) * hold}ms`);
			}
		}
	}, hold);
	await page.keyboard.press(key);
	await page.evaluate((hold) => {
		const w = window as Window & { __before?: WeakSet<Animation>; __stretch?: Map<string, string> };
		for (const a of document.getAnimations()) if (!w.__before?.has(a)) a.playbackRate = hold;
		const root = document.documentElement;
		const region = document.querySelector<HTMLElement>('[data-slot="toaster"]')!;
		for (const [name, value] of w.__stretch ?? []) {
			(name === '--palta-toast-fade-time' ? region : root).style.setProperty(name, value);
		}
	}, hold);
}

/** Presses Show four, which leaves Toast 2, 3 and 4 open, and returns its button for the next press. */
async function threeFromShowFour(page: Page) {
	const four = button(page, 'Show four');
	await trigger(four);
	await expect.poll(() => openTitles(page)).toEqual(['Toast 2', 'Toast 3', 'Toast 4']);
	await settle(page);
	await expect(toasts(page)).toHaveCount(3);
	return four;
}

test.beforeEach(async ({ page }) => {
	await open(page, '/toast');
});

test(
	'arrival: the new toast rises from below the stack into place, and the toast above rises with it by its height and the gap',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(180_000);
		await slow(page);
		await trigger(button(page, 'Show with description'));
		await expect.poll(() => openTitles(page), { timeout: slowSettle }).toEqual(['Settings saved']);
		await restOnList(page, slowSettle);
		const gap = await pixels(page, '--palta-space-2');

		const looks = await film(page, () => trigger(button(page, 'Show success')), 10000);
		const above = shownIn(looks, idOf(looks[0], 'Settings saved'));
		const arriving = shownIn(looks, lastId(looks, 'Saved'));
		const edge = above[0].bottom;
		const rest = arriving.at(-1)!;

		expect(arriving[0].top, 'first frame: below the stack bottom edge').toBeGreaterThanOrEqual(
			edge - 2
		);
		expectFalling(arriving.map((l) => l.top));
		// Its text shows no more than it has risen.
		const rise = arriving[0].top - rest.top;
		const ahead = arriving.filter((l) => l.ink > (arriving[0].top - l.top) / rise + 0.1);
		expect(
			ahead.map((l) => `${l.ink.toFixed(2)} at ${((arriving[0].top - l.top) / rise).toFixed(2)}`),
			'frames with the text shown ahead of the rise'
		).toEqual([]);
		const landed = arriving.find((l) => Math.abs(l.top - rest.top) <= 0.25)!;
		expect(
			span(arriving[0], landed),
			'ms from its first frame to its place'
		).toBeGreaterThanOrEqual(300);

		const travel = rest.height + gap;
		const tops = above.map((l) => l.top);
		expect(tops[0] - tops.at(-1)!, 'rise of the toast above').toBeCloseTo(travel, 0);
		expectFalling(tops);
		expect(maxStep(tops), 'largest one-frame step of the toast above').toBeLessThanOrEqual(
			travel / 3
		);

		// One row carries both: the gap between them holds in every frame.
		const gaps = arriving.flatMap((a) => {
			const b = above.find((l) => l.t === a.t);
			return b ? [a.top - b.bottom] : [];
		});
		expect(
			gaps.filter((g) => Math.abs(g - gap) > 1),
			'frames with another gap'
		).toEqual([]);
	}
);

test(
	'close of the middle of three: the toast above moves down over the closing one, the toast below stays',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(180_000);
		await slow(page);
		await raiseThree(page, slowSettle);
		await restOnList(page, slowSettle);
		const gap = await pixels(page, '--palta-space-2');

		const looks = await film(page, () => click(dismiss(page, 'Settings saved')), 8000);
		const above = shownIn(looks, idOf(looks[0], warningTitle));
		const closing = shownIn(looks, idOf(looks[0], 'Settings saved'));
		const below = shownIn(looks, idOf(looks[0], 'Saved'));
		await expect(toast(page, 'Settings saved')).toHaveCount(0);

		const travel = closing[0].height + gap;
		const tops = above.map((l) => l.top);
		expect(tops.at(-1)! - tops[0], 'drop of the toast above').toBeCloseTo(travel, 0);
		expectRising(tops);
		expect(maxStep(tops), 'largest one-frame step of the toast above').toBeLessThanOrEqual(
			travel / 3
		);
		const started = above.find((l) => Math.abs(l.top - tops[0]) > 0.25)!;
		const landed = above.find((l) => Math.abs(l.top - tops.at(-1)!) <= 0.25)!;
		expect(span(started, landed), 'ms the toast above is in motion').toBeGreaterThanOrEqual(200);

		expect(
			below.filter((l) => Math.abs(l.top - below[0].top) > 0.5).map((l) => l.top),
			'frames that moved the toast below'
		).toEqual([]);
		expect(below.at(-1)!.top - above.at(-1)!.bottom, 'gap at the end').toBeCloseTo(gap, 0);
	}
);

test(
	'close of the newest: it moves down from its place while it fades, and the toast above moves down with it',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(180_000);
		await slow(page);
		await trigger(button(page, 'Show with description'));
		await trigger(button(page, 'Show success'));
		await expect
			.poll(() => openTitles(page), { timeout: slowSettle })
			.toEqual(['Settings saved', 'Saved']);
		await restOnList(page, slowSettle);
		const gap = await pixels(page, '--palta-space-2');

		const looks = await film(page, () => click(dismiss(page, 'Saved')), 12000);
		const above = shownIn(looks, idOf(looks[0], 'Settings saved'));
		const leaving = shownIn(looks, idOf(looks[0], 'Saved')).filter((l) => l.opacity > 0.01);
		await expect(toast(page, 'Saved')).toHaveCount(0);

		const travel = leaving[0].height + gap;
		expectRising(leaving.map((l) => l.top));
		expectMiddleOpacity(leaving, 'the closing toast');
		expect(
			leaving.at(-1)!.top - leaving[0].top,
			'drop of the closing toast by its last visible frame'
		).toBeGreaterThan(travel / 2);

		const tops = above.map((l) => l.top);
		expect(tops.at(-1)! - tops[0], 'drop of the toast above').toBeCloseTo(travel, 0);
		expectRising(tops);
		expect(maxStep(tops), 'largest one-frame step of the toast above').toBeLessThanOrEqual(
			travel / 3
		);
	}
);

test(
	'eviction: Show four over three open toasts moves the toasts that stay only up from below the stack, and fades out the evicted ones under them',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(180_000);
		const four = await threeFromShowFour(page);
		await restOnList(page);
		await slow(page);

		const looks = await film(page, () => trigger(four), 12000);
		const evicted = looks[0].value.map((l) => l.id);
		const staying = looks
			.at(-1)!
			.value.filter((l) => l.state === 'open')
			.map((l) => l.id);
		expect(staying, 'open at the end').toHaveLength(3);
		expect(
			staying.filter((id) => evicted.includes(id)),
			'open before and after'
		).toEqual([]);
		const edge = looks[0].value.at(-1)!.bottom;

		let ended = 0;
		for (const id of staying) {
			const own = shownIn(looks, id);
			const tops = own.map((l) => l.top);
			const travel = tops[0] - tops.at(-1)!;
			expect(
				tops[0],
				`toast ${id}: first frame below the stack bottom edge`
			).toBeGreaterThanOrEqual(edge - 2);
			expectFalling(tops);
			expect(maxStep(tops), `toast ${id}: largest one-frame step`).toBeLessThanOrEqual(travel / 3);
			const last = own.findLastIndex((l, i) => i > 0 && l.top !== own[i - 1].top);
			ended = Math.max(ended, own[Math.max(last, 0)].t);
		}

		for (const id of evicted) expectMiddleOpacity(shownIn(looks, id), `evicted toast ${id}`);
		// The arrival's last frame of movement, plus 30ms of animation time.
		const after = looks.filter((f) => f.t >= ended + 30 / rate);
		expect(after.length, 'frames after the arrival ended').toBeGreaterThan(0);
		const left = after.flatMap((f) =>
			f.value.filter((l) => evicted.includes(l.id) && l.shown && l.opacity > 0.05)
		);
		expect(left, 'evicted toasts still showing after the arrival ended').toEqual([]);

		// With toasts of one height the rows that grow and shrink balance: the top of the stack holds.
		const top = shownIn(looks, evicted[0]).filter((l) => l.opacity > 0.01);
		expect(
			top.filter((l) => Math.abs(l.top - top[0].top) > 1).map((l) => l.top),
			'frames that moved the oldest evicted toast'
		).toEqual([]);
	}
);

test(
	'a close in the first 100ms of an arrival, by the close button or by eviction, moves no toast more than a third of a row in one frame',
	{ tag: '@motion' },
	async ({ page, browserName }) => {
		test.setTimeout(240_000);
		await slow(page);
		const gap = await pixels(page, '--palta-space-2');

		// Dismissed: the close button is pressed as soon as its middle is on screen.
		await trigger(button(page, 'Show with description'));
		await expect.poll(() => openTitles(page), { timeout: slowSettle }).toEqual(['Settings saved']);
		await restOnList(page, slowSettle);
		const close = dismiss(page, 'Saved');
		let looks = await film(
			page,
			async () => {
				await trigger(button(page, 'Show success'));
				await close.waitFor({ state: 'attached' });
				await page.waitForFunction(
					(el) => {
						const r = (el as Element).getBoundingClientRect();
						return r.top + r.height / 2 <= innerHeight - 2;
					},
					await close.elementHandle()
				);
				await pressMoving(close, browserName);
			},
			10000
		);
		await expect(toast(page, 'Saved')).toHaveCount(0);
		let id = idIn(looks, 'Saved');
		let own = track(looks, id);
		let closedAt = own.find((l) => l.state === 'closed')!;
		expect(span(own[0], closedAt), 'ms of the arrival before the close').toBeLessThan(100);
		const row = shownIn(looks, id)[0].height + gap;
		expectNoJump(looks, row, 'dismissed');

		// Evicted: three warnings open, then two successes; the second evicts the first.
		await open(page, '/toast');
		await slow(page);
		for (let i = 0; i < 3; i++) await trigger(button(page, 'Show warning'));
		await expect.poll(async () => (await openTitles(page)).length, { timeout: slowSettle }).toBe(3);
		await restOnList(page, slowSettle);
		looks = await film(
			page,
			async () => {
				await trigger(button(page, 'Show success'));
				await trigger(button(page, 'Show success'));
			},
			12000
		);
		const successes = [
			...new Set(looks.flatMap((f) => f.value.filter((l) => l.title === 'Saved').map((l) => l.id)))
		];
		expect(successes, 'successes raised').toHaveLength(2);
		id = successes[0];
		own = track(looks, id);
		closedAt = own.find((l) => l.state === 'closed')!;
		expect(closedAt, 'the first success is evicted').toBeDefined();
		expect(span(own[0], closedAt), 'ms of the arrival before the eviction').toBeLessThan(100);
		expectNoJump(looks, row, 'evicted');
	}
);

test(
	'a dialog that opens and closes over a showing toast leaves its box in place in every frame',
	{ tag: '@motion' },
	async ({ page }) => {
		const opener = button(page, 'Open dialog');
		await opener.scrollIntoViewIfNeeded();
		await click(button(page, 'Show warning'));
		const saved = toast(page, warningTitle);
		await expect(saved).toBeVisible();
		await settle(page);
		const rest = await rect(content(saved));
		const dialog = page.getByRole('dialog', { name: 'Edit name' });

		const looks = await film(
			page,
			async () => {
				await click(opener);
				await expect(dialog).toBeVisible();
				await settle(page);
				await click(dialog.getByRole('button', { name: 'Close', exact: true }));
				await expect(dialog).toHaveCount(0);
				await settle(page);
			},
			200
		);
		const off = looks
			.map((f) => f.value.find((l) => l.title === warningTitle))
			.filter(
				(l) =>
					!l ||
					!l.shown ||
					l.opacity < 0.99 ||
					Math.abs(l.x - rest.x) > 1 ||
					Math.abs(l.top - rest.y) > 1 ||
					Math.abs(l.width - rest.width) > 1 ||
					Math.abs(l.height - rest.height) > 1
			);
		expect(off, 'frames with the toast missing, faded or out of place').toEqual([]);
	}
);

test(
	'reduced motion: arrival, eviction and close fade, and each toast box changes place in one frame at most',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(240_000);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await open(page, '/toast');
		await slow(page);
		const success = button(page, 'Show success');
		const expectOneMoveAtMost = (looks: Frame<Look[]>[], what: string) => {
			const ids = new Set(looks.flatMap((f) => f.value.map((l) => l.id)));
			for (const id of ids)
				expect(moves(shownIn(looks, id)), `${what}: moves of toast ${id}`).toBeLessThanOrEqual(1);
		};
		const ready = async (count: number) => {
			await expect
				.poll(async () => (await openTitles(page)).length, { timeout: slowSettle })
				.toBe(count);
			await settle(page, slowSettle);
		};

		await trigger(button(page, 'Show warning'));
		await ready(1);
		await restOnList(page, slowSettle);

		let looks = await film(page, () => trigger(success), 6000);
		const first = lastId(looks, 'Saved');
		expectOneMoveAtMost(looks, 'arrival');
		expectMiddleOpacity(shownIn(looks, first), 'the arriving toast');

		await trigger(success);
		await ready(3);

		// A fourth evicts the oldest success.
		looks = await film(page, () => trigger(success), 6000);
		await ready(3);
		expectOneMoveAtMost(looks, 'eviction');
		const evicted = shownIn(looks, first);
		expect(
			evicted.some((l) => l.state === 'closed'),
			'the first success is evicted'
		).toBe(true);
		expectMiddleOpacity(evicted, 'the evicted toast');

		const middle = toasts(page).nth(1).getByRole('button', { name: 'Dismiss' });
		looks = await film(page, () => click(middle), 6000);
		await ready(2);
		expectOneMoveAtMost(looks, 'close');
		const closed = looks[0].value[1].id;
		expectMiddleOpacity(shownIn(looks, closed), 'the closing toast');
	}
);

/**
 * Raises two one-line successes with taps on a touch screen, leaving a collapsed deck, and drags
 * its front toward the end edge past a quarter of its width. Returns the finger, still down, and
 * the front's box at rest.
 */
async function swipeFront(page: Page) {
	const success = button(page, 'Show success');
	await success.tap();
	await success.tap();
	await expect.poll(async () => (await openTitles(page)).length).toBe(2);
	await settle(page);
	expectCollapsed(openIn(await page.evaluate(stack)), await deckTokens(page));
	const front = content(toasts(page).last());
	const rest = await rect(front);
	const finger = await Finger.on(page);
	const start: Point = { x: rest.x + rest.width * 0.3, y: rest.y + rest.height / 2 };
	const drag = rest.width / 4 + 40;
	await finger.down(start);
	await finger.through(line(start, { x: start.x + drag, y: start.y }, 20));
	expect((await rect(front)).x - rest.x, 'the toast follows the finger').toBeGreaterThan(drag - 16);
	return { finger, rest };
}

test(
	'a swipe closes the front of a collapsed deck, which slides past the viewport edge while the top of the stack holds',
	{ tag: ['@touch', '@motion'] },
	async ({ page }) => {
		test.setTimeout(180_000);
		const vw = await page.evaluate(() => document.documentElement.clientWidth);
		const { finger, rest } = await swipeFront(page);
		await slow(page);
		const looks = await film(page, () => finger.up(), 12000);
		await expect(toasts(page)).toHaveCount(1);

		const leaving = shownIn(looks, looks[0].value[1].id);
		expect(
			Math.max(...leaving.map((l) => l.x)),
			'start edge of the leaving toast at its furthest'
		).toBeGreaterThanOrEqual(vw);
		expectTopHolds(looks, 'swipe');
		const stays = looks.at(-1)!.value[0];
		expect(stays.bottom, 'bottom of the toast that stays').toBeCloseTo(rest.y + rest.height, 0);
	}
);

test(
	'under reduced motion a swipe that closes the front of a collapsed deck of two changes the top of the stack once at most',
	{ tag: ['@touch', '@motion'] },
	async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await open(page, '/toast');
		const { finger } = await swipeFront(page);
		const looks = await film(page, () => finger.up(), 1500);
		await expect(toasts(page)).toHaveCount(1);
		const tops = looks.map((f) => f.value[0]?.listTop).filter((t) => t !== undefined);
		expect(
			moves(tops.map((top) => ({ top }))),
			'changes of the top of the stack'
		).toBeLessThanOrEqual(1);
	}
);

test(
	'hover fans the collapsed deck out and back with no jump, no box above the region top and no card below the front',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(300_000);
		await raiseThree(page);
		await away(page);
		await settle(page);
		const tokens = await deckTokens(page);
		await slow(page, { at: 0.025 });
		let expanded: Look[] = [];
		const looks = await film(
			page,
			async () => {
				await restOnList(page, 120_000);
				expanded = openIn(await page.evaluate(stack));
				await away(page);
				await settle(page, 120_000);
			},
			300
		);
		const first = openIn(looks[0].value);
		expectCollapsed(first, tokens);
		expectExpanded(expanded, tokens);
		expectCollapsed(openIn(looks.at(-1)!.value), tokens);
		expectNoJump(looks, first.at(-1)!.height + tokens.gap, 'hover');
		expectInsideTop(looks, 'hover');
		const front = first.at(-1)!.id;
		const under = looks.flatMap((f) => f.value.filter((l) => l.id === front && l.below !== null));
		expect(
			under.map((l) => l.below),
			'frames with a toast just below the front'
		).toEqual([]);
	}
);

test(
	'Tab from the page fans the collapsed deck out to the list and Shift+Tab back out folds it, with no jump',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(300_000);
		await raiseThree(page);
		await away(page);
		await settle(page);
		const tokens = await deckTokens(page);
		const stop = await lastStopBefore(page);
		await stop.focus();
		await slow(page, { at: 0.01 });
		let expanded: Look[] = [];
		const looks = await film(
			page,
			async () => {
				const first = dismiss(page, warningTitle);
				// Firefox can stop on the region before its first close button.
				for (
					let i = 0;
					i < 2 && !(await first.evaluate((el) => el === document.activeElement));
					i++
				) {
					await pressHeld(page, 'Tab');
				}
				await expect(first).toBeFocused();
				await settle(page, 90_000);
				expanded = openIn(await page.evaluate(stack));
				await pressHeld(page, 'Shift+Tab');
				await expect(stop).toBeFocused();
				await settle(page, 90_000);
			},
			300
		);
		const first = openIn(looks[0].value);
		expectCollapsed(first, tokens);
		expectExpanded(expanded, tokens);
		expectCollapsed(openIn(looks.at(-1)!.value), tokens);
		expectNoJump(looks, first.at(-1)!.height + tokens.gap, 'Tab');
	}
);

test(
	'an arrival into a collapsed deck of toasts of one height keeps the top of the stack and moves no box more than a third of a row in a frame',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(180_000);
		const success = button(page, 'Show success');
		await success.click();
		await success.click();
		await expect.poll(async () => (await openTitles(page)).length).toBe(2);
		await settle(page);
		const tokens = await deckTokens(page);
		await slow(page);
		const looks = await film(page, () => click(success), 12000);
		const front = openIn(looks[0].value).at(-1)!;
		expectTopHolds(looks, 'arrival');
		expectNoJump(looks, front.height + tokens.gap, 'arrival');
		expectCollapsed(openIn(looks.at(-1)!.value), tokens);
	}
);

test(
	'Show four over three successes in a collapsed deck keeps the top of the stack and every box below the region top',
	{ tag: '@motion' },
	async ({ page }) => {
		test.setTimeout(180_000);
		const four = await threeFromShowFour(page);
		const tokens = await deckTokens(page);
		expectCollapsed(openIn(await page.evaluate(stack)), tokens);
		await slow(page);
		const looks = await film(page, () => click(four), 12000);
		await expect(toasts(page)).toHaveCount(3);
		expectCollapsed(openIn(looks.at(-1)!.value), tokens);
		expectTopHolds(looks, 'Show four');
		expectInsideTop(looks, 'Show four');
	}
);
