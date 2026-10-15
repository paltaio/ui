import { expect, test } from '@playwright/test';
import { frames } from './animation.js';
import { open } from './gallery.js';
import { center, visibleBox } from './geometry.js';
import {
	readFrom,
	settle,
	startStream,
	stopStream,
	transcript,
	withoutScrollAnchoring
} from './message-scroller.js';

test.describe('without scroll anchoring, the fallback', () => {
	test.beforeEach(async ({ page }) => {
		await withoutScrollAnchoring(page);
		await page.addInitScript(() => {
			type Work = Window & {
				work?: {
					frame: number;
					observerCalls: { frame: number; reads: number; offsets: number; writes: number }[];
					scrollReads: number[];
					frameCalls: { reads: number; queries: number }[];
				};
			};
			const w = window as Work;
			const work = (w.work = {
				frame: 0,
				observerCalls: [],
				scrollReads: [],
				frameCalls: []
			} as NonNullable<Work['work']>);
			const tick = () => {
				work.frame++;
				requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
			let reads: { count: number; offsets: number; writes: number; queries?: number } | null = null;
			// Animation-frame callbacks queued from a transcript's scroll event: their box reads and
			// their queries for the units.
			let inTranscriptScroll = false;
			const raf = window.requestAnimationFrame.bind(window);
			window.requestAnimationFrame = (callback: FrameRequestCallback) => {
				if (!inTranscriptScroll) return raf(callback);
				return raf((time) => {
					const outer = reads;
					reads = { count: 0, offsets: 0, writes: 0, queries: 0 };
					try {
						callback(time);
					} finally {
						work.frameCalls.push({ reads: reads.count, queries: reads.queries ?? 0 });
						reads = outer;
					}
				});
			};
			const query = Element.prototype.querySelectorAll;
			Element.prototype.querySelectorAll = function (this: Element, selectors: string) {
				if (reads && reads.queries !== undefined && selectors.includes('data-message')) {
					reads.queries++;
				}
				return query.call(this, selectors);
			} as typeof Element.prototype.querySelectorAll;
			const proto = Element.prototype;
			const rect = proto.getBoundingClientRect;
			proto.getBoundingClientRect = function (this: Element) {
				if (reads) reads.count++;
				return rect.call(this);
			};
			for (const name of ['scrollTop', 'scrollHeight', 'clientHeight'] as const) {
				const descriptor = Object.getOwnPropertyDescriptor(proto, name);
				const get = descriptor?.get;
				const set = descriptor?.set;
				if (!descriptor || !get) throw new Error(`no ${name} getter`);
				Object.defineProperty(proto, name, {
					...descriptor,
					get(this: Element) {
						if (reads) reads.offsets++;
						return get.call(this);
					},
					...(set
						? {
								set(this: Element, value: number) {
									if (reads) reads.writes++;
									set.call(this, value);
								}
							}
						: {})
				});
			}
			for (const name of ['scrollTo', 'scrollBy'] as const) {
				const original = proto[name] as (...args: unknown[]) => void;
				Object.defineProperty(proto, name, {
					configurable: true,
					writable: true,
					value(this: Element, ...args: unknown[]) {
						if (reads) reads.writes++;
						return original.apply(this, args);
					}
				});
			}

			// ScrollArea's observer is the one that observes its scrollbars; the others in the
			// transcript are the fallback's.
			const kinds = new WeakMap<ResizeObserver, { scrollArea: boolean; inside: boolean }>();
			const Resize = ResizeObserver;
			class Watched extends Resize {
				constructor(callback: ResizeObserverCallback) {
					const kind = { scrollArea: false, inside: false };
					super((records, observer) => {
						if (kind.scrollArea || !kind.inside) return callback(records, observer);
						const outer = reads;
						reads = { count: 0, offsets: 0, writes: 0 };
						try {
							callback(records, observer);
						} finally {
							const { count, offsets, writes } = reads;
							work.observerCalls.push({ frame: work.frame, reads: count, offsets, writes });
							reads = outer;
						}
					});
					kinds.set(this, kind);
				}
				override observe(target: Element, options?: ResizeObserverOptions) {
					const kind = kinds.get(this);
					if (kind && target.matches('[data-slot="scroll-area-scrollbar"]')) kind.scrollArea = true;
					if (kind && target.closest('[data-slot="message-scroller"]')) kind.inside = true;
					super.observe(target, options);
				}
			}
			globalThis.ResizeObserver = Watched;

			const perEvent = new WeakMap<Event, number>();
			const wrapped = new WeakMap<object, EventListener>();
			const add = EventTarget.prototype.addEventListener;
			const remove = EventTarget.prototype.removeEventListener;
			EventTarget.prototype.addEventListener = function (
				this: EventTarget,
				type: string,
				listener: EventListenerOrEventListenerObject | null,
				options?: boolean | AddEventListenerOptions
			) {
				if (type !== 'scroll' || !listener) return add.call(this, type, listener, options);
				const handler = listener;
				let wrapper = wrapped.get(handler);
				if (!wrapper) {
					wrapper = function (this: EventTarget, event: Event) {
						const inside =
							event.target instanceof Element &&
							event.target.closest('[data-slot="message-scroller"]') !== null;
						const outer = reads;
						const outerScroll = inTranscriptScroll;
						reads = { count: 0, offsets: 0, writes: 0 };
						inTranscriptScroll = inside;
						try {
							return typeof handler === 'function'
								? handler.call(this, event)
								: handler.handleEvent(event);
						} finally {
							inTranscriptScroll = outerScroll;
							if (inside) {
								let index = perEvent.get(event);
								if (index === undefined) {
									index = work.scrollReads.push(0) - 1;
									perEvent.set(event, index);
								}
								work.scrollReads[index] += reads.count;
							}
							reads = outer;
						}
					};
					wrapped.set(handler, wrapper);
				}
				return add.call(this, type, wrapper, options);
			};
			EventTarget.prototype.removeEventListener = function (
				this: EventTarget,
				type: string,
				listener: EventListenerOrEventListenerObject | null,
				options?: boolean | EventListenerOptions
			) {
				const wrapper = listener ? wrapped.get(listener) : undefined;
				return remove.call(this, type, wrapper ?? listener, options);
			};
		});
		await open(page, '/message-scroller');
	});

	test('the page has no scroll anchoring', async ({ page }) => {
		const t = transcript(page, 'large');
		expect(await page.evaluate(() => CSS.supports('overflow-anchor', 'auto'))).toBe(false);
		expect(await t.viewport.evaluate((el) => getComputedStyle(el).overflowAnchor)).toBe('none');
	});

	test(
		'while a reply streams away from the end, at most one observer callback runs per frame, with at most 3 offset reads, 2 box reads and one write',
		{ tag: '@motion' },
		async ({ page }) => {
			test.setTimeout(180_000);
			const t = transcript(page, 'large');
			await t.viewport.scrollIntoViewIfNeeded();
			await readFrom(t, t.all.nth(999));
			await page.evaluate(() => {
				const work = (window as Window & { work?: { observerCalls: unknown[] } }).work;
				if (work) work.observerCalls.length = 0;
			});
			await startStream(t);
			await frames(page, 600);
			await stopStream(t);
			type Call = { frame: number; reads: number; offsets: number; writes: number };
			const calls = await page.evaluate(
				() => (window as Window & { work?: { observerCalls: Call[] } }).work?.observerCalls ?? []
			);
			expect(calls.length, 'the fallback corrected the growth').toBeGreaterThan(0);
			const perFrame = new Map<number, number>();
			for (const { frame } of calls) perFrame.set(frame, (perFrame.get(frame) ?? 0) + 1);
			expect(Math.max(...perFrame.values()), 'callbacks in one frame').toBeLessThanOrEqual(1);
			expect(
				Math.max(...calls.map(({ offsets }) => offsets)),
				'offset reads in one callback'
			).toBeLessThanOrEqual(3);
			expect(
				Math.max(...calls.map(({ reads }) => reads)),
				'box reads in one callback'
			).toBeLessThanOrEqual(2);
			expect(
				Math.max(...calls.map(({ writes }) => writes)),
				'writes in one callback'
			).toBeLessThanOrEqual(1);
		}
	);

	test('a scroll reads no box in its event, and its frame callback queries the units once and reads at most ceil(log2(n)) + 2 boxes for n units', async ({
		page
	}) => {
		const t = transcript(page, 'large');
		await t.viewport.scrollIntoViewIfNeeded();
		const n = await t.all.count();
		expect(n).toBe(2000);
		await page.evaluate(() => {
			const work = (window as Window & { work?: { scrollReads: number[]; frameCalls: unknown[] } })
				.work;
			if (work) {
				work.scrollReads.length = 0;
				work.frameCalls.length = 0;
			}
		});
		const at = center(await visibleBox(t.viewport));
		await page.mouse.move(at.x, at.y);
		for (let i = 0; i < 10; i++) {
			await page.mouse.wheel(0, -400);
			await frames(page, 2);
		}
		await settle(t.viewport);
		const { scrollReads, frameCalls } = await page.evaluate(() => {
			const work = (
				window as Window & {
					work?: { scrollReads: number[]; frameCalls: { reads: number; queries: number }[] };
				}
			).work;
			return { scrollReads: work?.scrollReads ?? [], frameCalls: work?.frameCalls ?? [] };
		});
		expect(scrollReads.length, 'scroll events').toBeGreaterThan(0);
		expect(Math.max(...scrollReads), 'box reads in a scroll event').toBe(0);
		const picks = frameCalls.filter((call) => call.queries > 0);
		expect(picks.length, 'frame callbacks that picked a unit').toBeGreaterThan(0);
		expect(
			Math.max(...frameCalls.map((call) => call.queries)),
			'unit queries in one callback'
		).toBe(1);
		expect(
			Math.max(...frameCalls.map((call) => call.reads)),
			'box reads in one callback'
		).toBeLessThanOrEqual(Math.ceil(Math.log2(n)) + 2);
	});
});
