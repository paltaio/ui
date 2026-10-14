import { expect, type Locator, type Page } from '@playwright/test';

export interface Frame<T> {
	t: number;
	value: T;
}

interface Recorder {
	frames: Frame<unknown>[];
	stopAt: number;
	done: boolean;
}

type RecorderWindow = Window & { __rec?: Recorder };

/**
 * Measures `target` with `measure` on every animation frame while `act` runs, and for `settleMs`
 * after it. `measure` runs in the page, so it can only use its argument and browser globals.
 * `t` is milliseconds from the start of the recording to the start of the frame. Start the motion
 * in `act` with `click` or `press`.
 */
export async function record<T>(
	target: Locator,
	measure: (el: Element) => T,
	act: () => Promise<unknown>,
	settleMs: number
): Promise<Frame<T>[]> {
	await target.evaluate((el, src) => {
		const fn = new Function(`return (${src})`)() as (el: Element) => unknown;
		const rec: Recorder = { frames: [], stopAt: Infinity, done: false };
		(window as RecorderWindow).__rec = rec;
		const start = performance.now();
		const step = (now = performance.now()) => {
			rec.frames.push({ t: now - start, value: fn(el) });
			if (now < rec.stopAt) requestAnimationFrame(step);
			else rec.done = true;
		};
		step();
	}, measure.toString());
	await act();
	const page = target.page();
	await page.evaluate((ms) => {
		(window as RecorderWindow).__rec!.stopAt = performance.now() + ms;
	}, settleMs);
	await page.waitForFunction(() => (window as RecorderWindow).__rec!.done);
	return page.evaluate(() => (window as RecorderWindow).__rec!.frames as Frame<T>[]);
}

/** The values strictly between `low` and `high`, a pixel in from each: frames in mid-motion. */
export const between = (values: number[], low: number, high: number) =>
	values.filter((value) => value > low + 1 && value < high - 1);

/** Fails on a value more than half a pixel below the one before it, or below `from` for the first. */
export function expectRising(values: number[], from = -Infinity) {
	values.forEach((value, i) => {
		expect(value, `frame ${i} rises`).toBeGreaterThanOrEqual((values[i - 1] ?? from) - 0.5);
	});
}

/** Fails on a value more than half a pixel above the one before it, or above `from` for the first. */
export function expectFalling(values: number[], from = Infinity) {
	values.forEach((value, i) => {
		expect(value, `frame ${i} falls`).toBeLessThanOrEqual((values[i - 1] ?? from) + 0.5);
	});
}

/**
 * How much of the element shows, in percent: its opacity, or 0 once it is out of the page or
 * hidden. A `measure` for `record`.
 */
export const shown = (el: Element) =>
	el.isConnected && el.checkVisibility({ visibilityProperty: true })
		? Number(getComputedStyle(el).opacity) * 100
		: 0;

/** Fails unless the values, from `shown`, fall from shown to hidden through more than two frames. */
export function expectFadeOut(values: number[]) {
	expect(values[0], 'shown when it starts to close').toBeGreaterThan(99);
	expectFalling(values);
	expect(between(values, 0, 100).length, 'frames between shown and hidden').toBeGreaterThan(2);
	expect(values.at(-1), 'hidden at the end').toBe(0);
}

/**
 * Records `content` with `shown` while `close` starts its exit and `reopen` opens it again once it
 * shows less than `at` percent. Fails unless the same element turns around where it got to: it
 * falls, then rises from above 0 back to shown.
 */
export async function expectTurnaround(
	content: Locator,
	close: () => Promise<unknown>,
	reopen: () => Promise<unknown>,
	{ at = 60, settleMs = 2000 } = {}
) {
	const page = content.page();
	const node = await content.elementHandle();
	const values = (
		await record(
			content,
			shown,
			async () => {
				await close();
				await page.waitForFunction(
					([el, at]) => Number(getComputedStyle(el as Element).opacity) * 100 < (at as number),
					[node, at] as const
				);
				await reopen();
			},
			settleMs
		)
	).map((frame) => frame.value);
	expect(await content.evaluate((el, old) => el === old, node), 'the same element').toBe(true);
	const low = Math.min(...values);
	const turn = values.indexOf(low);
	expect(low, 'turned around before it hid').toBeGreaterThan(5);
	expect(low, 'turned around after it started to close').toBeLessThan(at);
	expectFalling(values.slice(0, turn + 1));
	expectRising(values.slice(turn), low);
	expect(between(values.slice(turn), low, 100).length, 'frames on the way back').toBeGreaterThan(1);
	expect(values.at(-1), 'shown at the end').toBeGreaterThan(99);
}

// Headless WebKit can draw no animation frames for a few hundred milliseconds while Playwright
// delivers a click or a key press, so a recording would see the motion jump. In WebKit the
// actions that start a recorded motion come from page script.
const webkit = (page: Page) => page.context().browser()?.browserType().name() === 'webkit';

/** Clicks `target` to start a recorded motion. */
export async function click(target: Locator) {
	if (webkit(target.page())) await target.evaluate((el) => (el as HTMLElement).click());
	else await target.click();
}

/**
 * Presses `key` on the focused element to start a recorded motion. Only for components whose key
 * handlers act on dispatched key events.
 */
export async function press(page: Page, key: string) {
	if (!webkit(page)) return page.keyboard.press(key);
	await page.evaluate((key) => {
		const el = document.activeElement ?? document.body;
		for (const type of ['keydown', 'keyup']) {
			el.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
		}
	}, key);
}

/**
 * The scroll offsets of the window and of every element that scrolls around `loc`, past the
 * first `skip` scroll containers. A change means the page moved.
 */
export const outerScroll = (loc: Locator, skip = 0) =>
	loc.evaluate((el, skipped) => {
		const out = [window.scrollX, window.scrollY];
		let left = skipped;
		for (let p = el.parentElement; p; p = p.parentElement) {
			const s = getComputedStyle(p);
			const scrolls = /(auto|scroll)/.test(s.overflowX + s.overflowY);
			if (!scrolls) continue;
			if (left > 0) {
				left--;
				continue;
			}
			out.push(p.scrollLeft, p.scrollTop);
		}
		return out;
	}, skip);

/** What draws a focus ring: outline and box shadow. */
export const ring = (loc: Locator) =>
	loc.evaluate((el) => {
		const s = getComputedStyle(el);
		return {
			outline:
				s.outlineStyle === 'none'
					? 'none'
					: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
			shadow: s.boxShadow
		};
	});
