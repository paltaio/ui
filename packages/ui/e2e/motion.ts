import { expect, type Locator, type Page } from '@playwright/test';
import { pass } from './animation.js';
import type { Point } from './geometry.js';
import { mouseThrough } from './pointer.js';
import { stepper } from '../src/lib/components/timeline.test.utils.js';

export interface Frame<T> {
	t: number;
	value: T;
}

interface Recorder {
	frames: Frame<unknown>[];
	stopAt: number;
	done: boolean;
	/** The time of the last recorded frame on the stepped timeline, or null on the page clock. */
	stepped: number | null;
}

type RecorderWindow = Window & { __rec?: Recorder };

/**
 * Measures `target` with `measure` on every animation frame while `act` runs, and for `settleMs`
 * after it. `measure` runs in the page, so it can only use its argument and browser globals.
 * `t` is milliseconds from the start of the recording to the start of the frame. Start the motion
 * in `act` with `click` or `press`. With `stepped`, the animations on `target` and inside it run on
 * a timeline of exact 60 Hz frames, one per recorded frame (`stepper`), and `t` and `settleMs`
 * are on that timeline. A change to the DOM under `target` holds the animations it starts at once.
 */
export async function record<T>(
	target: Locator,
	measure: (el: Element) => T,
	act: () => Promise<unknown>,
	settleMs: number,
	{ stepped = false } = {}
): Promise<Frame<T>[]> {
	await target.evaluate(
		(el, { src, stepperSrc }) => {
			const fn = new Function(`return (${src})`)() as (el: Element) => unknown;
			const step = stepperSrc
				? (
						new Function(`return (${stepperSrc})`)() as () => (
							scope: Element,
							advance?: boolean
						) => number
					)()
				: null;
			const held = new MutationObserver(() => step?.(el, false));
			if (step) held.observe(el, { attributes: true, childList: true, subtree: true });
			const rec: Recorder = { frames: [], stopAt: Infinity, done: false, stepped: null };
			(window as RecorderWindow).__rec = rec;
			const start = performance.now();
			const frame = (now = performance.now()) => {
				const t = step ? (rec.stepped = step(el)) : now - start;
				rec.frames.push({ t, value: fn(el) });
				if ((step ? t : now) < rec.stopAt) requestAnimationFrame(frame);
				else {
					held.disconnect();
					rec.done = true;
				}
			};
			frame();
		},
		{ src: measure.toString(), stepperSrc: stepped ? stepper.toString() : null }
	);
	await act();
	const page = target.page();
	await page.evaluate((ms) => {
		const rec = (window as RecorderWindow).__rec!;
		rec.stopAt = (rec.stepped ?? performance.now()) + ms;
	}, settleMs);
	await page.waitForFunction(() => (window as RecorderWindow).__rec!.done);
	return page.evaluate(() => (window as RecorderWindow).__rec!.frames as Frame<T>[]);
}

/**
 * The values strictly between `a` and `b`, in either order, `margin` pixels in from each: frames
 * in mid-motion.
 */
export function between(values: number[], a: number, b: number, margin = 1) {
	const low = Math.min(a, b);
	const high = Math.max(a, b);
	return values.filter((value) => value > low + margin && value < high - margin);
}

/**
 * Fails on a frame where the value changed by more than a motion of `distance` over `ms` can move
 * it in the time since the frame before, at up to six times its average speed: a jump. `times`
 * holds each frame's time in milliseconds.
 */
export function expectNoJump(
	values: number[],
	times: number[],
	distance: number,
	ms: number,
	label?: string
) {
	for (let i = 1; i < values.length; i++) {
		const reach = (Math.abs(distance) * 6 * (times[i] - times[i - 1])) / ms + 1;
		const what = label ? `${label}: frame ${i} steps` : `frame ${i} steps`;
		expect(Math.abs(values[i] - values[i - 1]), what).toBeLessThanOrEqual(reach);
	}
}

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

interface Step {
	type: 'pointerdown' | 'pointermove' | 'pointerup';
	at: Point;
}

const moves = (points: Point[]) => points.map((at): Step => ({ type: 'pointermove', at }));

/**
 * The main mouse button, to drive a recorded drag on `target`. Each move is followed by an
 * animation frame. In WebKit the pointer events go to `target` from page script, as to an element
 * that captured the pointer, so only for components whose pointer handlers act on dispatched
 * events.
 */
export class Drag {
	private at: Point = { x: 0, y: 0 };

	constructor(private target: Locator) {}

	private get page() {
		return this.target.page();
	}

	/**
	 * Sends `steps` from page script. A frame follows each move, and a release waits until `rest`
	 * milliseconds after the step before it.
	 */
	private send(steps: Step[], rest = 0) {
		return this.target.evaluate(
			async (el, { steps, rest }) => {
				const frame = () => new Promise(requestAnimationFrame);
				for (const { type, at } of steps) {
					if (type === 'pointerup') {
						const end = performance.now() + rest;
						while (performance.now() < end) await frame();
					}
					el.dispatchEvent(
						new PointerEvent(type, {
							bubbles: true,
							cancelable: true,
							composed: true,
							pointerId: 1,
							pointerType: 'mouse',
							isPrimary: true,
							button: type === 'pointermove' ? -1 : 0,
							buttons: type === 'pointerup' ? 0 : 1,
							clientX: at.x,
							clientY: at.y
						})
					);
					if (type === 'pointermove') await frame();
				}
			},
			{ steps, rest }
		);
	}

	/**
	 * Presses at `from`, moves through `points`, and releases `rest` milliseconds after the frame
	 * of the last move. In WebKit the whole drag runs in one page script, so no round trip to the
	 * test comes between its events.
	 */
	async run(from: Point, points: Point[], { rest = 0 } = {}) {
		if (!webkit(this.page)) {
			await this.down(from);
			await this.through(points);
			if (rest > 0) await pass(this.page, rest);
			return this.up();
		}
		this.at = points.at(-1) ?? from;
		const release: Step = { type: 'pointerup', at: this.at };
		await this.send([{ type: 'pointerdown', at: from }, ...moves(points), release], rest);
	}

	async down(at: Point) {
		this.at = at;
		if (webkit(this.page)) return this.send([{ type: 'pointerdown', at }]);
		await this.page.mouse.move(at.x, at.y);
		await this.page.mouse.down();
	}

	async through(points: Point[]) {
		if (points.length > 0) this.at = points.at(-1)!;
		if (webkit(this.page)) return this.send(moves(points));
		await mouseThrough(this.page, points);
	}

	/**
	 * Releases the button. In WebKit the release comes from page script, and a press made with
	 * `page.mouse` stays down: release it with `page.mouse.up()` once the recording ends.
	 */
	async up() {
		if (webkit(this.page)) return this.send([{ type: 'pointerup', at: this.at }]);
		await this.page.mouse.up();
	}

	async dblclick(at: Point) {
		if (!webkit(this.page)) return this.page.mouse.dblclick(at.x, at.y);
		for (let i = 0; i < 2; i++) {
			await this.down(at);
			await this.up();
		}
		await this.target.dispatchEvent('dblclick');
	}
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

/** What a frame of `recordPress` holds: the middle of the button and the panel's top and bottom. */
interface Pressed {
	x: number;
	y: number;
	top: number;
	bottom: number;
}

/**
 * Records, in every frame from just before a click on the middle of `target` until 300ms after
 * `settled` resolves, the middle of `target`, which its pressed scale does not
 * move, and the top and bottom of the dialog or popover panel around it.
 */
export async function recordPress(target: Locator, settled: () => Promise<unknown>) {
	const page = target.page();
	const box = await target.boundingBox();
	if (!box) throw new Error('the button is not visible');
	const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	return record(
		target,
		(el): Pressed => {
			const button = el.getBoundingClientRect();
			const panel = el.closest('dialog, [data-slot="popover-content"]')?.getBoundingClientRect();
			return {
				x: button.x + button.width / 2,
				y: button.y + button.height / 2,
				top: panel ? panel.top : NaN,
				bottom: panel ? panel.bottom : NaN
			};
		},
		async () => {
			await page.mouse.click(at.x, at.y);
			await settled();
		},
		300
	);
}

/**
 * Fails on a frame from `recordPress` where the button's middle or the panel's `edge` is more than
 * half a pixel from where it was before the press, on a frame with no panel around the button
 * (the recording measures the element pressed, which is detached once the button mounts again),
 * and when 10 frames or fewer were recorded.
 */
export function expectHeldInEveryFrame(frames: Frame<Pressed>[], edge: 'top' | 'bottom') {
	const [rest] = frames;
	if (!rest) throw new Error('no frames recorded');
	const lost = frames.find(({ value }) => !Number.isFinite(value[edge]));
	expect(lost, 'a frame with no panel around the button').toBeUndefined();
	const moved = frames
		.map(({ t, value }) => ({
			t: Math.round(t),
			x: value.x - rest.value.x,
			y: value.y - rest.value.y,
			[edge]: value[edge] - rest.value[edge]
		}))
		.filter((frame) => [frame.x, frame.y, frame[edge]].some((d) => Math.abs(d) > 0.5));
	expect(
		moved.slice(0, 3),
		`${moved.length} frames where the button or the panel's ${edge} edge moved, the first ones`
	).toEqual([]);
	expect(frames.length, 'frames recorded').toBeGreaterThan(10);
}
