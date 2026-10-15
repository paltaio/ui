import { expect, test, type Page } from '@playwright/test';
import { pass } from './animation.js';
import { open } from './gallery.js';
import { visibleBox } from './geometry.js';
import {
	choose,
	modes,
	settle,
	transcript,
	type Transcript,
	withoutScrollAnchoring
} from './message-scroller.js';
import { click } from './motion.js';
import {
	checkGlide,
	type Activation
} from '../src/lib/components/message-scroller/glide.test.utils.js';
import { Finger } from './pointer.js';

/**
 * Slows the glide five times: event time stamps and animation-frame times run at a fifth of the
 * page clock, so the glide, timed from the press's time stamp to each frame's time, takes 2s.
 */
const slowGlide = (page: Page) =>
	page.addInitScript(() => {
		const slow = (time: number) => origin + (time - origin) * 0.2;
		const origin = performance.now();
		const descriptor = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp');
		const get = descriptor?.get;
		if (!descriptor || !get) throw new Error('no timeStamp getter');
		Object.defineProperty(Event.prototype, 'timeStamp', {
			...descriptor,
			get(this: Event) {
				return slow(get.call(this));
			}
		});
		const raf = window.requestAnimationFrame.bind(window);
		window.requestAnimationFrame = (callback) => raf((time) => callback(slow(time)));
	});

interface Sample {
	frame: number;
	/** The frame's time, from its animation-frame callbacks. */
	time: number;
	top: number;
	height: number;
	client: number;
	fromEnd: number;
	gliding: boolean;
	atEnd: boolean;
	watched: number;
}

interface Write {
	frame: number;
	top: number;
	before: number;
}

interface Probe {
	frame: number;
	/** The frame's time, from the probe's animation-frame callback. */
	time: number;
	activation: number;
	/** The view at the last press on a jump control, and the press's `timeStamp`. */
	pressed: Activation | null;
	writes: Write[];
	samples: Sample[];
	start(viewport: Element): void;
	watch(node: Element | null): void;
}

type ProbeWindow = Window & { probe?: Probe };

/**
 * From the page load on: counts animation frames, notes each `scrollTo` and `scrollTop` write to a
 * transcript viewport with its frame and target, and notes the frame of each click on a jump
 * control. `probe.start(viewport)` then samples that transcript once per frame, after the frame's
 * layout and resize observers: in a `ResizeObserver` on the content column created after the
 * component's, and in an animation frame callback when the content has not changed since.
 */
const instrument = (page: Page) =>
	page.addInitScript(() => {
		const probe: Probe = {
			frame: 0,
			time: 0,
			activation: -1,
			pressed: null,
			writes: [],
			samples: [],
			start: () => undefined,
			watch: () => undefined
		};
		(window as ProbeWindow).probe = probe;
		const tick = (time: number) => {
			probe.frame++;
			probe.time = time;
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
		const isViewport = (el: Element) =>
			el.getAttribute('data-slot') === 'scroll-area-viewport' &&
			el.querySelector('[data-slot="message-scroller-end"]') !== null;
		const proto = Element.prototype;
		const descriptor = Object.getOwnPropertyDescriptor(proto, 'scrollTop');
		const set = descriptor?.set;
		if (!descriptor || !set) throw new Error('no scrollTop setter');
		Object.defineProperty(proto, 'scrollTop', {
			...descriptor,
			set(this: Element, value: number) {
				if (isViewport(this))
					probe.writes.push({ frame: probe.frame, top: value, before: this.scrollTop });
				set.call(this, value);
			}
		});
		const scrollTo = proto.scrollTo as (...args: unknown[]) => void;
		Object.defineProperty(proto, 'scrollTo', {
			configurable: true,
			writable: true,
			value(this: Element, ...args: unknown[]) {
				if (isViewport(this)) {
					const [first, second] = args;
					const top =
						typeof first === 'object' && first !== null
							? ((first as ScrollToOptions).top ?? this.scrollTop)
							: Number(second);
					probe.writes.push({ frame: probe.frame, top, before: this.scrollTop });
				}
				return scrollTo.apply(this, args);
			}
		});
		addEventListener(
			'click',
			(event) => {
				const jump =
					event.target instanceof Element &&
					event.target.closest('[data-slot="message-scroller-jump"]');
				if (!jump) return;
				probe.activation = probe.frame;
				const viewport = jump
					.closest('[data-slot="message-scroller"]')
					?.querySelector('[data-slot="message-scroller-end"]')
					?.closest('[data-slot="scroll-area-viewport"]');
				if (!viewport) return;
				probe.pressed = {
					time: event.timeStamp,
					top: viewport.scrollTop,
					height: viewport.scrollHeight,
					client: viewport.clientHeight
				};
			},
			true
		);
		probe.start = (viewport) => {
			const end = viewport.querySelector('[data-slot="message-scroller-end"]');
			const root = viewport.closest('[data-slot="message-scroller"]');
			const column = end?.parentElement;
			if (!end || !root || !column) throw new Error('not a transcript viewport');
			let watched: Element | null = null;
			probe.watch = (node) => (watched = node);
			const messages = root.querySelector('[data-slot="message-scroller-messages"]');
			let height = viewport.scrollHeight;
			let count = messages?.childElementCount ?? 0;
			const take = () => {
				height = viewport.scrollHeight;
				count = messages?.childElementCount ?? 0;
				const top = viewport.getBoundingClientRect().top + viewport.clientTop;
				const sample: Sample = {
					frame: probe.frame,
					time: probe.time,
					top: viewport.scrollTop,
					height,
					client: viewport.clientHeight,
					fromEnd: end.getBoundingClientRect().bottom - (top + viewport.clientHeight),
					gliding: root.hasAttribute('data-gliding'),
					atEnd: root.hasAttribute('data-at-end'),
					watched: watched ? watched.getBoundingClientRect().top - top : NaN
				};
				if (probe.samples.at(-1)?.frame === sample.frame) probe.samples.pop();
				probe.samples.push(sample);
			};
			new ResizeObserver(take).observe(column);
			// Queued from a scroll listener added after the component's, so it runs after the
			// component's own frame callback.
			let queued = false;
			viewport.addEventListener(
				'scroll',
				() => {
					if (queued) return;
					queued = true;
					requestAnimationFrame(() => {
						queued = false;
						take();
					});
				},
				{ passive: true }
			);
			const step = () => {
				if (viewport.scrollHeight === height && (messages?.childElementCount ?? 0) === count) {
					take();
				}
				requestAnimationFrame(step);
			};
			requestAnimationFrame(step);
		};
	});

const probeOf = (page: Page) =>
	page.evaluate(() => {
		const probe = (window as ProbeWindow).probe;
		if (!probe) throw new Error('no probe');
		return {
			frame: probe.frame,
			activation: probe.activation,
			pressed: probe.pressed,
			writes: probe.writes,
			samples: probe.samples
		};
	});

/** Waits for `count` frames by the page's frame count. */
async function framesFrom(page: Page, count: number) {
	const from = (await probeOf(page)).frame;
	await page.waitForFunction(
		(until) => ((window as ProbeWindow).probe?.frame ?? 0) >= until,
		from + count,
		{ timeout: 30_000 }
	);
}

/**
 * Sets the example's jump to smooth and its stream to `speed`, starts the stream, scrolls to the
 * first message and starts sampling. Resolves once the jump control shows.
 */
async function ready(page: Page, t: Transcript, speed: string | null) {
	await t.viewport.scrollIntoViewIfNeeded();
	await choose(t.region, 'Jump', 'Smooth');
	if (speed) await choose(t.region, 'Speed', speed);
	await t.button('Start stream').click();
	await expect(t.button('Stop stream')).toHaveAttribute('aria-pressed', 'true');
	await t.viewport.evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }));
	await settle(t.viewport);
	await expect(t.jump).toHaveAttribute('data-state', 'visible');
	await t.viewport.evaluate((el) => (window as ProbeWindow).probe?.start(el));
	await framesFrom(page, 3);
}

/**
 * Fails unless the glide from the press matches its timing and motion (`checkGlide`). Returns the
 * landing frame.
 */
function expectGlide(samples: Sample[], pressed: Activation | null) {
	if (!pressed) throw new Error('the press did not land');
	const { problems, landing } = checkGlide(samples, pressed);
	expect(problems, 'the glide').toEqual([]);
	return landing ? (samples.find((s) => s.time === landing.time)?.frame ?? Infinity) : Infinity;
}

/** Fails unless every sample from `from` on is at the end. */
function expectAtEnd(samples: Sample[], from: number) {
	const after = samples.filter((s) => s.frame > from);
	expect(after.length, 'frames after landing').toBeGreaterThan(20);
	expect(
		after.filter((s) => Math.abs(s.fromEnd) >= 1).map((s) => s.frame),
		'frames away from the end'
	).toEqual([]);
}

type Input = 'wheel' | 'PageUp' | 'ArrowUp' | 'Shift+Space' | 'thumb' | 'selection' | 'touch';

/** Firefox scrolls these asynchronously, and the glide's writes win over them. */
const notStoppedInFirefox = new Set<Input>(['wheel', 'PageUp', 'ArrowUp', 'Shift+Space']);

/** Scrolls up with `input`, the way a reader would, and lets go. */
async function scrollUp(page: Page, t: Transcript, input: Input) {
	const box = await visibleBox(t.viewport);
	const x = box.x + box.width / 2;
	switch (input) {
		case 'wheel':
			await page.mouse.move(x, box.y + box.height / 2);
			await page.mouse.wheel(0, -400);
			return;
		case 'thumb': {
			const thumb = await visibleBox(t.bar.locator('[data-slot="scroll-area-thumb"]'));
			const at = { x: thumb.x + thumb.width / 2, y: thumb.y + thumb.height / 2 };
			await page.mouse.move(at.x, at.y);
			await page.mouse.down();
			await page.mouse.move(at.x, at.y - 80, { steps: 4 });
			await page.mouse.up();
			return;
		}
		case 'selection': {
			const text = await t.viewport.evaluate((el) => {
				const top = el.getBoundingClientRect().top + el.clientTop;
				const p = [...el.querySelectorAll('[data-message] p')].find((node) => {
					const r = node.getBoundingClientRect();
					return r.top >= top + 20 && r.bottom <= top + el.clientHeight;
				});
				if (!p) throw new Error('no paragraph in view');
				const r = p.getBoundingClientRect();
				return { x: r.left + 4, y: r.top + Math.min(r.height / 2, 8) };
			});
			await page.mouse.move(text.x, text.y);
			await page.mouse.down();
			await page.mouse.move(text.x + 20, box.y - 20, { steps: 4 });
			await pass(page, 500);
			await page.mouse.up();
			return;
		}
		case 'touch': {
			const finger = await Finger.on(page);
			await finger.drag({ x, y: box.y + box.height * 0.3 }, { x, y: box.y + box.height * 0.8 });
			return;
		}
		default:
			await page.keyboard.press(input);
	}
}

/**
 * From the top, starts a smooth jump and scrolls up with `input` 4 frames into the glide. Resolves
 * to the samples from the input on and the index of the first that moved the view up, or `null`
 * when the view did not move up while the glide still ran: Playwright's input can land a few
 * frames late, after the glide has landed.
 */
async function interrupt(page: Page, t: Transcript, input: Input) {
	await t.viewport.evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }));
	await settle(t.viewport);
	await expect(t.jump).toHaveAttribute('data-state', 'visible');
	await click(t.jump);
	await framesFrom(page, 4);
	await expect(t.root, 'still gliding at the input').toHaveAttribute('data-gliding');
	const at = (await probeOf(page)).frame;
	await scrollUp(page, t, input);
	await settle(t.viewport);
	const after = (await probeOf(page)).samples.filter((s) => s.frame >= at);
	// Any move up past rounding counts: a key's scroll animation can start with a 1px step, which
	// the glide already takes for the reader's.
	const moved = after.findIndex((s, i) => i > 0 && s.top < after[i - 1].top - 0.5);
	return { after, moved: moved > 0 && after[moved - 1].gliding ? moved : null };
}

/**
 * Starts a smooth jump from the top while the reply streams, scrolls up with `input` 4 frames into
 * the glide, and checks that the glide stops in the frame the movement is seen, nothing writes
 * toward the end from that frame on, and the topmost message in view stays within 1px over 60
 * frames. The input must move the view while the glide still runs; when it lands after the glide,
 * the jump and the input run once more.
 */
async function expectStopped(page: Page, t: Transcript, input: Input) {
	await ready(page, t, 'One chunk per frame');
	let { after, moved } = await interrupt(page, t, input);
	if (moved === null) ({ after, moved } = await interrupt(page, t, input));
	if (moved === null) throw new Error('the view did not move up while the glide ran, twice');
	const seen = after[moved].frame;
	expect(
		after.slice(moved, moved + 3).some((s) => !s.gliding),
		'data-gliding off within 2 frames of the movement'
	).toBe(true);
	await expect(t.root).not.toHaveAttribute('data-gliding');
	await expect(t.root).not.toHaveAttribute('data-at-end');

	const id = await t.viewport.evaluate((el) => {
		const top = el.getBoundingClientRect().top + el.clientTop;
		const found = [...el.querySelectorAll('[data-message]')].find(
			(node) => node.getBoundingClientRect().top >= top - 0.5
		);
		return found?.getAttribute('data-message') ?? null;
	});
	if (!id) throw new Error('no message in view');
	await t.viewport.evaluate((el, id) => {
		const probe = (window as ProbeWindow).probe;
		probe?.watch(el.querySelector(`[data-message="${id}"]`));
	}, id);
	const from = (await probeOf(page)).frame + 1;
	await framesFrom(page, 61);
	const { samples, writes } = await probeOf(page);
	const later = samples.filter((s) => s.frame >= from);
	const tops = later.map((s) => s.watched);
	expect(Math.max(...tops) - Math.min(...tops), 'the message in view moves').toBeLessThanOrEqual(1);
	expect(
		later.filter((s) => s.gliding || s.atEnd).map((s) => s.frame),
		'back to the end'
	).toEqual([]);
	expect(
		writes
			.filter((w) => w.frame >= seen && (w.top >= 1e8 || w.top > w.before + 48))
			.map((w) => `frame ${w.frame}: ${w.before} to ${w.top}`),
		'writes toward the end from the frame the view moved up'
	).toEqual([]);
	await t.button('Stop stream').click();
}

for (const mode of modes) {
	test.describe(mode.name, () => {
		test.beforeEach(async ({ page }) => {
			if (!mode.native) await withoutScrollAnchoring(page);
			await instrument(page);
		});

		test.describe('landing', () => {
			test.beforeEach(async ({ page }) => {
				await open(page, '/message-scroller');
			});

			for (const speed of ['One chunk per frame', 'Ten chunks per second']) {
				test(
					`from message 1 at ${speed.toLowerCase()}, a smooth jump snaps to the glide distance, eases to the end 400ms after the press, and the end then holds`,
					{ tag: '@motion' },
					async ({ page }) => {
						const t = transcript(page, 'streaming');
						await ready(page, t, speed);
						await click(t.jump);
						await expect(t.root, 'data-gliding at the activation').toHaveAttribute('data-gliding');
						await expect(t.viewport, 'focus at the activation').toBeFocused();
						await framesFrom(page, 50);
						const { samples, pressed } = await probeOf(page);
						if (!pressed) throw new Error('the press did not land');
						expect(
							pressed.height - pressed.client - pressed.top,
							'farther than the glide'
						).toBeGreaterThan(Math.min(3 * pressed.client, 1800));
						expectAtEnd(samples, expectGlide(samples, pressed));
						await t.button('Stop stream').click();
					}
				);
			}

			test(
				'from the first of two thousand messages, a smooth jump snaps to the glide distance and eases to the end 400ms after the press',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'large');
					await ready(page, t, null);
					await click(t.jump);
					await framesFrom(page, 50);
					const { samples, pressed } = await probeOf(page);
					expectAtEnd(samples, expectGlide(samples, pressed));
					await t.button('Stop stream').click();
				}
			);

			test(
				'a smooth jump whose stream stops 10 frames in still lands 400ms after the press',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'streaming');
					await ready(page, t, 'One chunk per frame');
					await click(t.jump);
					await framesFrom(page, 10);
					await click(t.button('Stop stream'));
					await framesFrom(page, 40);
					const { samples, pressed } = await probeOf(page);
					expectGlide(samples, pressed);
				}
			);

			test(
				'a smooth jump from 200px above the end glides there, landing by the first frame at or after 400ms',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'streaming');
					await ready(page, t, 'One chunk per frame');
					await t.viewport.evaluate((el) =>
						el.scrollTo({ top: el.scrollHeight - el.clientHeight - 200, behavior: 'instant' })
					);
					await settle(t.viewport);
					await expect(t.jump).toHaveAttribute('data-state', 'visible');
					await click(t.jump);
					await framesFrom(page, 40);
					const { samples, pressed } = await probeOf(page);
					expectGlide(samples, pressed);
					await t.button('Stop stream').click();
				}
			);

			test(
				'a wheel turned down during a smooth jump leaves it gliding to the end',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'streaming');
					await ready(page, t, 'One chunk per frame');
					await click(t.jump);
					await framesFrom(page, 4);
					const box = await visibleBox(t.viewport);
					await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
					await page.mouse.wheel(0, 200);
					await expect(t.root).not.toHaveAttribute('data-gliding');
					await expect(t.root).toHaveAttribute('data-at-end');
					await framesFrom(page, 30);
					const { samples } = await probeOf(page);
					expect(Math.abs(samples.at(-1)?.fromEnd ?? NaN), 'at the end').toBeLessThan(1);
					await t.button('Stop stream').click();
				}
			);
		});

		for (const glide of ['default', 'slowed'] as const) {
			test.describe(`interrupted, with the ${glide} glide`, () => {
				test.beforeEach(async ({ page }) => {
					if (glide === 'slowed') await slowGlide(page);
					await open(page, '/message-scroller');
				});

				for (const input of [
					'wheel',
					'PageUp',
					'ArrowUp',
					'Shift+Space',
					'thumb',
					'selection'
				] as const) {
					test(
						`${input} up during a smooth jump stops it, and nothing pulls the reader back`,
						{ tag: '@motion' },
						async ({ page, browserName }) => {
							test.fail(
								browserName === 'firefox' && notStoppedInFirefox.has(input),
								'Firefox: wheel and keys do not stop the glide'
							);
							test.skip(
								browserName === 'firefox' && input === 'selection' && glide === 'default',
								"Firefox's selection autoscroll starts after the default glide lands; the slowed glide covers it"
							);
							test.setTimeout(60_000);
							await expectStopped(page, transcript(page, 'streaming'), input);
						}
					);
				}

				test(
					'a finger dragging up during a smooth jump stops it, and nothing pulls the reader back',
					{ tag: ['@motion', '@touch'] },
					async ({ page }) => {
						test.setTimeout(60_000);
						await expectStopped(page, transcript(page, 'streaming'), 'touch');
					}
				);

				for (const input of ['wheel', 'PageUp'] as const) {
					test(
						`in Firefox, ${input} up during a smooth jump does not stop it, and the glide lands at the end`,
						{ tag: '@motion' },
						async ({ page, browserName }) => {
							test.skip(browserName !== 'firefox', 'Firefox only');
							const t = transcript(page, 'streaming');
							await ready(page, t, 'One chunk per frame');
							await click(t.jump);
							await framesFrom(page, 4);
							await expect(t.root).toHaveAttribute('data-gliding');
							await scrollUp(page, t, input);
							await expect(t.root).not.toHaveAttribute('data-gliding');
							await expect(t.root).toHaveAttribute('data-at-end');
							await t.button('Stop stream').click();
						}
					);
				}
			});
		}

		test.describe('under reduced motion', () => {
			test.use({ reducedMotion: 'reduce' });

			test(
				'a smooth jump is instant: at the end in the first frame, with no glide',
				{ tag: '@motion' },
				async ({ page }) => {
					await open(page, '/message-scroller');
					const t = transcript(page, 'streaming');
					await ready(page, t, 'One chunk per frame');
					await click(t.jump);
					await expect(t.viewport).toBeFocused();
					await framesFrom(page, 20);
					const { samples, activation } = await probeOf(page);
					const after = samples.filter((s) => s.frame > activation);
					expect(after.length).toBeGreaterThan(10);
					expect(
						after.filter((s) => Math.abs(s.fromEnd) >= 1 || s.gliding).map((s) => s.frame),
						'frames away from the end or gliding'
					).toEqual([]);
					await t.button('Stop stream').click();
				}
			);
		});
	});
}
