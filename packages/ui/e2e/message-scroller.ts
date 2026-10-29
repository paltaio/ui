import { expect, type Locator, type Page } from '@playwright/test';
import { example } from './gallery.js';
import { center, visibleBox } from './geometry.js';
import { click } from './motion.js';

export const examples = {
	streaming: { title: 'Streaming reply', transcript: 'Streaming transcript' },
	history: { title: 'Long history', transcript: 'Long transcript' },
	resizing: { title: 'Messages that change size', transcript: 'Resizing transcript' },
	empty: { title: 'Empty transcript', transcript: 'New transcript' },
	narrow: { title: 'Narrow screen', transcript: 'Narrow transcript' },
	large: { title: 'Two thousand messages', transcript: 'Large transcript' }
} as const;

export type ExampleName = keyof typeof examples;

/** The parts of one gallery example. */
export function transcript(page: Page, name: ExampleName) {
	const { title, transcript: label } = examples[name];
	const region = example(page, title);
	const root = region.locator('[data-slot="message-scroller"]');
	const viewport = region.getByRole('region', { name: label, exact: true });
	const area = viewport.locator('xpath=..');
	const bar = area.locator(
		'xpath=./*[@data-slot="scroll-area-scrollbar"][@data-orientation="vertical"]'
	);
	return {
		region,
		root,
		viewport,
		area,
		bar,
		thumb: bar.locator('[data-slot="scroll-area-thumb"]'),
		start: root.locator('[data-slot="message-scroller-start"]'),
		messages: root.locator('[data-slot="message-scroller-messages"]'),
		end: root.locator('[data-slot="message-scroller-end"]'),
		jump: root.locator('[data-slot="message-scroller-jump"]'),
		status: root.locator('[data-slot="message-scroller-status"]'),
		all: root.locator('[data-message]'),
		button: (name: string | RegExp) => region.getByRole('button', { name, exact: true })
	};
}

export type Transcript = ReturnType<typeof transcript>;

export const modes = [
	{ name: 'with scroll anchoring', native: true },
	{ name: 'without scroll anchoring', native: false }
] as const;

/**
 * Takes away CSS scroll anchoring before the page loads, as in Safari 26 and earlier:
 * `CSS.supports` answers false for `overflow-anchor`, and every element gets
 * `overflow-anchor: none`.
 */
export const withoutScrollAnchoring = (page: Page) =>
	page.addInitScript(() => {
		const supports = CSS.supports.bind(CSS);
		Object.defineProperty(CSS, 'supports', {
			configurable: true,
			value: (property: string, value?: string) =>
				property.includes('overflow-anchor')
					? false
					: value === undefined
						? supports(property)
						: supports(property, value)
		});
		const sheet = new CSSStyleSheet();
		sheet.replaceSync('* { overflow-anchor: none !important; }');
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
	});

/** Pixels of transcript below the viewport's bottom edge: 0 at the end. */
export const fromEnd = (viewport: Locator) =>
	viewport.evaluate((el) => {
		const end = el.querySelector('[data-slot="message-scroller-end"]');
		if (!end) throw new Error('no end sentinel');
		const top = el.getBoundingClientRect().top + el.clientTop;
		return end.getBoundingClientRect().bottom - (top + el.clientHeight);
	});

/**
 * For `record`: the top of the element from the top edge of the transcript viewport it scrolls in,
 * NaN outside a transcript.
 */
export const topInFrame = (el: Element) => {
	const viewport = el
		.closest('[data-slot="message-scroller"]')
		?.querySelector('[data-slot="message-scroller-end"]')
		?.closest('[data-slot="scroll-area-viewport"]');
	if (!viewport) return NaN;
	return (
		el.getBoundingClientRect().top - (viewport.getBoundingClientRect().top + viewport.clientTop)
	);
};

/** The top of the element from the top edge of the transcript viewport it scrolls in. */
export async function topIn(target: Locator) {
	const top = await target.evaluate(topInFrame);
	if (Number.isNaN(top)) throw new Error('not in a transcript');
	return top;
}

export interface EndFrame {
	now: number;
	fromEnd: number;
	atEnd: boolean;
	jump: string | null;
	reading: boolean;
	/** Scroll writes counted by `watchScrollWrites` so far. */
	writes: number;
	/** Whether the vertical scrollbar shows: not hidden, and not fully transparent. */
	bar: boolean;
	/** The thumb's top from the top of its scrollbar. */
	thumb: number;
}

/**
 * For `record` on a transcript viewport: the page time, the distance from the end, `data-at-end`,
 * the jump control's `data-state`, whether the example says the reader is reading earlier
 * messages, the scroll writes so far, whether the vertical scrollbar shows, and the thumb's top in
 * its scrollbar.
 */
export const endFrame = (el: Element): EndFrame => {
	const root = el.closest('[data-slot="message-scroller"]');
	const end = el.querySelector('[data-slot="message-scroller-end"]');
	const top = el.getBoundingClientRect().top + el.clientTop;
	return {
		now: performance.now(),
		fromEnd: end ? end.getBoundingClientRect().bottom - (top + el.clientHeight) : NaN,
		atEnd: root?.hasAttribute('data-at-end') ?? false,
		jump:
			root?.querySelector('[data-slot="message-scroller-jump"]')?.getAttribute('data-state') ??
			null,
		reading: el.closest('section')?.textContent?.includes('Reading earlier messages') ?? false,
		writes: (window as Window & { viewportWrites?: number }).viewportWrites ?? 0,
		...(() => {
			const bar = el.parentElement?.querySelector(
				':scope > [data-slot="scroll-area-scrollbar"][data-orientation="vertical"]'
			);
			const thumb = bar?.querySelector('[data-slot="scroll-area-thumb"]');
			if (!bar || !thumb) return { bar: false, thumb: NaN };
			const style = getComputedStyle(bar);
			return {
				bar: style.visibility !== 'hidden' && parseFloat(style.opacity) > 0,
				thumb: thumb.getBoundingClientRect().top - bar.getBoundingClientRect().top
			};
		})()
	};
};

/** Whether the transcript's vertical scrollbar shows: not hidden, and not fully transparent. */
export const barShown = (t: Transcript) =>
	t.bar.evaluate((el) => {
		const style = getComputedStyle(el);
		return style.visibility !== 'hidden' && parseFloat(style.opacity) > 0;
	});

/**
 * Whether the bar shows, or its fade-in toward shown runs with no delay. A busy Chromium can start
 * the fade a frame or two after the style asks for it, and holds the bar hidden until then.
 */
export const barShowing = (t: Transcript) =>
	t.bar.evaluate((el) => {
		const style = getComputedStyle(el);
		if (style.visibility !== 'hidden' && parseFloat(style.opacity) > 0) return true;
		return el
			.getAnimations()
			.some(
				(a) =>
					a instanceof CSSTransition &&
					a.transitionProperty === 'opacity' &&
					a.effect instanceof KeyframeEffect &&
					a.playState === 'running' &&
					a.effect.getTiming().delay === 0 &&
					a.effect.getKeyframes().at(-1)?.opacity === '1'
			);
	});

interface HoverLog {
	/** How many frames came before the first `pointermove` to the point `pointFromEdge` moves to. */
	moved: number | null;
	/** Whether the bar had `data-hovered`, in each animation frame. */
	frames: boolean[];
	stop: () => void;
}

type HoverWindow = Window & { hoverLog?: HoverLog };

/**
 * From now on, notes in each animation frame whether the bar has `data-hovered`, and how many
 * frames came before the first `pointermove` to `px` pixels in from the area's inline end edge.
 * A page that scrolls under a still mouse can get moves at its old point first, which WebKit
 * sends. Resolves to a reader, which stops the notes.
 */
export async function watchHovered(t: Transcript, px: number) {
	await t.bar.evaluate((el, px) => {
		let running = true;
		const moved = (event: PointerEvent) => {
			const x = el.parentElement!.getBoundingClientRect().right - px;
			if (Math.abs(event.clientX - x) < 1) log.moved ??= log.frames.length;
		};
		const log: HoverLog = {
			moved: null,
			frames: [],
			stop: () => {
				running = false;
				document.removeEventListener('pointermove', moved, { capture: true });
			}
		};
		(window as HoverWindow).hoverLog = log;
		document.addEventListener('pointermove', moved, { capture: true });
		const step = () => {
			if (!running) return;
			log.frames.push(el.hasAttribute('data-hovered'));
			requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	}, px);
	return () =>
		t.bar.evaluate(() => {
			const log = (window as HoverWindow).hoverLog!;
			log.stop();
			return { moved: log.moved, frames: log.frames };
		});
}

/**
 * Moves the mouse `px` pixels in from the transcript area's inline end edge, at `share` of its
 * height: inside the scrollbar's reveal zone below 24px.
 */
export async function pointFromEdge(t: Transcript, px: number, share = 0.5) {
	const box = await visibleBox(t.area);
	await t.area.page().mouse.move(box.x + box.width - px, box.y + box.height * share);
}

/** The topmost message whose top is at or below the viewport's top edge, by its `data-message`. */
export const topmostVisible = (viewport: Locator) =>
	viewport.evaluate((el) => {
		const top = el.getBoundingClientRect().top + el.clientTop;
		const found = [...el.querySelectorAll('[data-message]')].find(
			(node) => node.getBoundingClientRect().top >= top - 0.5
		);
		const id = found?.getAttribute('data-message');
		if (!id) throw new Error('no message in view');
		return id;
	});

/** Scrolls `target` to the top edge of its viewport and waits for the scroll to settle. */
export async function readFrom(t: Transcript, target: Locator) {
	await target.evaluate((el) => el.scrollIntoView({ block: 'start' }));
	await settle(t.viewport);
	await expect(t.root).not.toHaveAttribute('data-at-end');
}

/**
 * Waits until the scroll position has held for 10 painted frames, measured from the start or from
 * the end: away from the end the offset holds while the transcript grows below, and at the end
 * the distance from the end does.
 */
export const settle = (viewport: Locator) =>
	viewport.evaluate(
		(el) =>
			new Promise<void>((resolve) => {
				let last = [NaN, NaN];
				let still = 0;
				const check = () => {
					const now = [el.scrollTop, el.scrollHeight - el.scrollTop];
					still = now[0] === last[0] || now[1] === last[1] ? still + 1 : 0;
					last = now;
					if (still >= 10) resolve();
					else requestAnimationFrame(() => setTimeout(check));
				};
				requestAnimationFrame(() => setTimeout(check));
			})
	);

/**
 * Scrolls so the top of the message holding `target` sits `share` of the way down the viewport,
 * and returns the topmost message in view above it, which a change in `target` must not move.
 */
export async function placeBelowTop(t: Transcript, target: Locator, share: number) {
	const holder = target.locator('xpath=ancestor-or-self::*[@data-message][1]');
	const top = await topIn(holder);
	await t.viewport.evaluate(
		(el, [top, share]) => {
			el.scrollTop += top - el.clientHeight * share;
		},
		[top, share] as const
	);
	await settle(t.viewport);
	const watchedId = await topmostVisible(t.viewport);
	const above = await holder.evaluate((el, id) => {
		const watched = el.parentElement?.querySelector(`:scope > [data-message="${id}"]`);
		return Boolean(
			watched && watched.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
		);
	}, watchedId);
	expect(above, 'a message shows above the one that changes').toBe(true);
	return { holder, watched: t.root.locator(`[data-message="${watchedId}"]`) };
}

/** Scrolls the viewport to the start of its content at once, whatever its scroll-behavior. */
export const toStart = (viewport: Locator) =>
	viewport.evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }));

/**
 * The first collapsed tool-call button in the transcript, found once and then by its name, so it
 * stays the same button once it expands.
 */
export async function toolCall(t: Transcript) {
	const first = t.messages
		.getByRole('button', { expanded: false })
		.filter({ hasNotText: 'Show all lines' })
		.first();
	const name = ((await first.textContent()) ?? '').replace(/\s+/g, ' ').trim();
	expect(name, 'a tool call has a name').not.toBe('');
	const button = t.messages.getByRole('button', { name, exact: true });
	await expect(button).toHaveCount(1);
	return button;
}

/** Scrolls the viewport `px` pixels up from where it is, from page script in an animation frame. */
export const scrollUpInFrame = (viewport: Locator, px: number) =>
	viewport.evaluate(
		(el, px) =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => {
					el.scrollTop -= px;
					resolve();
				})
			),
		px
	);

/** Clicks the button from page script in an animation frame, so its update lands in that frame. */
export const clickInFrame = (target: Locator) =>
	target.evaluate(
		(el) =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => {
					(el as HTMLElement).click();
					resolve();
				})
			)
	);

/** Picks `option` in the example's native select named `name`. */
export async function choose(region: Locator, name: string, option: string) {
	await region.getByRole('combobox', { name, exact: true }).selectOption({ label: option });
}

/** Starts the stream of the example at one chunk per frame, where it has a speed. */
export async function startStream(t: Transcript, { perFrame = true } = {}) {
	const speed = t.region.getByRole('combobox', { name: 'Speed', exact: true });
	if (perFrame && (await speed.count()) > 0) {
		await choose(t.region, 'Speed', 'One chunk per frame');
	}
	await click(t.button('Start stream'));
	await expect(t.button('Stop stream')).toHaveAttribute('aria-pressed', 'true');
}

export async function stopStream(t: Transcript) {
	await click(t.button('Stop stream'));
	await expect(t.button('Start stream')).toHaveAttribute('aria-pressed', 'false');
}

/** One line of the transcript's body text: the viewport's line height. */
export const lineHeight = (viewport: Locator) =>
	viewport.evaluate((el) => {
		const style = getComputedStyle(el);
		return parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
	});

/** The height of the last message. */
export const lastHeight = (t: Transcript) =>
	t.all.last().evaluate((el) => el.getBoundingClientRect().height);

export interface Painted {
	frames: unknown[];
	stopAt: number;
	done: boolean;
}

export type PaintedWindow = Window & { __painted?: Painted };

/**
 * Like `record`, but measures each frame as it is painted: after the frame's layout and resize
 * observers. A `ResizeObserver` on the content column, created after the component's, measures
 * every frame the content changes size, after the component's own corrections. An animation frame
 * callback measures the other frames, and only when the content holds the same messages at the
 * same height as at the last measure, so an update made between frames is never measured before
 * the frame that lays it out. One value per frame, the last one taken.
 */
export async function recordPainted<T>(
	target: Locator,
	measure: (el: Element) => T,
	act: () => Promise<unknown>,
	settleMs: number
): Promise<T[]> {
	await target.evaluate((el, src) => {
		const fn = new Function(`return (${src})`)() as (el: Element) => unknown;
		const root = el.closest('[data-slot="message-scroller"]') ?? el;
		const end = root.querySelector('[data-slot="message-scroller-end"]');
		const viewport = end?.closest('[data-slot="scroll-area-viewport"]');
		const column = end?.parentElement;
		const messages = root.querySelector('[data-slot="message-scroller-messages"]');
		if (!viewport || !column || !messages) throw new Error('not in a transcript');
		const rec: Painted = { frames: [], stopAt: Infinity, done: false };
		(window as PaintedWindow).__painted = rec;
		let frame = 0;
		let taken = -1;
		let height = viewport.scrollHeight;
		let count = messages.childElementCount;
		const take = () => {
			height = viewport.scrollHeight;
			count = messages.childElementCount;
			const value = fn(el);
			if (taken === frame) rec.frames[rec.frames.length - 1] = value;
			else rec.frames.push(value);
			taken = frame;
		};
		const observer = new ResizeObserver(take);
		observer.observe(column);
		const step = () => {
			frame++;
			if (viewport.scrollHeight === height && messages.childElementCount === count) take();
			if (performance.now() < rec.stopAt) requestAnimationFrame(step);
			else {
				observer.disconnect();
				rec.done = true;
			}
		};
		requestAnimationFrame(step);
	}, measure.toString());
	await act();
	const page = target.page();
	await page.evaluate((ms) => {
		const rec = (window as PaintedWindow).__painted;
		if (rec) rec.stopAt = performance.now() + ms;
	}, settleMs);
	await page.waitForFunction(() => (window as PaintedWindow).__painted?.done === true);
	return page.evaluate(() => ((window as PaintedWindow).__painted?.frames ?? []) as T[]);
}

/** Waits until the running `recordPainted` has `count` frames. */
export const recordedFrames = (page: Page, count: number) =>
	page.waitForFunction(
		(count) => ((window as PaintedWindow).__painted?.frames.length ?? 0) >= count,
		count,
		{ timeout: 150_000 }
	);

/** Fails on any value more than 1px from `from`, listing the moves. */
export const expectStill = (values: number[], from: number) =>
	expect(
		values.filter((value) => Math.abs(value - from) > 1).map((value) => value - from),
		'frames that moved the message in view'
	).toEqual([]);

/**
 * From now on, counts the scroll writes to the viewport and the elements in it: `scrollTo`,
 * `scrollBy`, `scrollIntoView` and the `scrollTop` setter. Resolves to a reader.
 */
export async function watchScrollWrites(viewport: Locator) {
	await viewport.evaluate((el) => {
		const w = window as Window & { viewportWrites?: number };
		w.viewportWrites = 0;
		const proto = Element.prototype;
		const descriptor = Object.getOwnPropertyDescriptor(proto, 'scrollTop');
		const set = descriptor?.set;
		if (!descriptor || !set) throw new Error('no scrollTop setter');
		Object.defineProperty(proto, 'scrollTop', {
			...descriptor,
			set(this: Element, value: number) {
				if (el.contains(this)) w.viewportWrites = (w.viewportWrites ?? 0) + 1;
				set.call(this, value);
			}
		});
		for (const name of ['scrollTo', 'scrollBy', 'scrollIntoView'] as const) {
			const original = proto[name] as (...args: unknown[]) => void;
			Object.defineProperty(proto, name, {
				configurable: true,
				writable: true,
				value(this: Element, ...args: unknown[]) {
					if (el.contains(this)) w.viewportWrites = (w.viewportWrites ?? 0) + 1;
					return original.apply(this, args);
				}
			});
		}
	});
	return () =>
		viewport.page().evaluate(() => (window as Window & { viewportWrites?: number }).viewportWrites);
}

/** Turns the wheel over the viewport until it reaches the end. */
export async function wheelToEnd(page: Page, t: Transcript) {
	const at = center(await visibleBox(t.viewport));
	await page.mouse.move(at.x, at.y);
	for (let i = 0; i < 40 && Math.abs(await fromEnd(t.viewport)) >= 1; i++) {
		await page.mouse.wheel(0, 2000);
		await settle(t.viewport);
	}
}

export interface LoadFrame {
	fromEnd: number;
	shown: boolean;
	writes: string[];
}

export type LoadWindow = Window & {
	loadFrames?: Record<string, LoadFrame[]>;
	loadStop?: boolean;
};

/**
 * From the page load on, notes on every animation frame, for each transcript by its label: the
 * distance from the end, whether its last message (or the viewport) shows, and the scroll writes
 * to its viewport so far.
 */
export const watchLoad = (page: Page) =>
	page.addInitScript(() => {
		const w = window as LoadWindow;
		const seen: Record<string, LoadFrame[]> = (w.loadFrames = {});
		const writes = new WeakMap<Element, string[]>();
		const note = (el: Element, kind: string) => {
			if (el.getAttribute('data-slot') !== 'scroll-area-viewport') return;
			if (!el.closest('[data-slot="message-scroller"]')) return;
			const list = writes.get(el) ?? [];
			list.push(kind);
			writes.set(el, list);
		};
		const proto = Element.prototype;
		const descriptor = Object.getOwnPropertyDescriptor(proto, 'scrollTop');
		const set = descriptor?.set;
		if (!descriptor || !set) throw new Error('no scrollTop setter');
		Object.defineProperty(proto, 'scrollTop', {
			...descriptor,
			set(this: Element, value: number) {
				note(this, 'scrollTop');
				set.call(this, value);
			}
		});
		for (const name of ['scrollTo', 'scrollBy', 'scrollIntoView'] as const) {
			const original = proto[name] as (...args: unknown[]) => void;
			Object.defineProperty(proto, name, {
				configurable: true,
				writable: true,
				value(this: Element, ...args: unknown[]) {
					note(this, name);
					return original.apply(this, args);
				}
			});
		}
		const step = () => {
			for (const end of document.querySelectorAll('[data-slot="message-scroller-end"]')) {
				const viewport = end.closest('[data-slot="scroll-area-viewport"]');
				if (!viewport || !/(auto|scroll)/.test(getComputedStyle(viewport).overflowY)) continue;
				const label = viewport.getAttribute('aria-label') ?? '';
				const top = viewport.getBoundingClientRect().top + viewport.clientTop;
				const all = viewport.querySelectorAll('[data-message]');
				const target = all[all.length - 1] ?? viewport;
				(seen[label] ??= []).push({
					fromEnd: end.getBoundingClientRect().bottom - (top + viewport.clientHeight),
					shown: target.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
					writes: [...(writes.get(viewport) ?? [])]
				});
			}
			if (!w.loadStop) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	});

export const stopWatchingLoad = (page: Page) =>
	page.evaluate(() => {
		const w = window as LoadWindow;
		w.loadStop = true;
		return w.loadFrames ?? {};
	});

/**
 * Fails unless every transcript got exactly one write, `scrollTo`, and every frame from the first
 * after it is at the end. With `before: 'none'`, the first frame already follows the write. No
 * frame hides the transcript.
 */
export function expectAtEndAfterOneWrite(
	frames: Record<string, LoadFrame[]>,
	{ before }: { before: 'any' | 'none' }
) {
	const labels = Object.values(examples).map((e) => e.transcript);
	expect(Object.keys(frames).sort(), 'transcripts seen').toEqual([...labels].sort());
	for (const label of labels) {
		const list = frames[label];
		const first = list.findIndex((frame) => frame.writes.length > 0);
		expect(first, `${label}: a frame after the mount write`).toBeGreaterThanOrEqual(0);
		if (before === 'none') expect(first, `${label}: the write before the first frame`).toBe(0);
		expect(list.at(-1)?.writes, `${label}: writes`).toEqual(['scrollTo']);
		list.slice(first).forEach((frame, i) => {
			expect(Math.abs(frame.fromEnd), `${label}, frame ${first + i}: from the end`).toBeLessThan(1);
		});
		list.forEach((frame, i) => expect(frame.shown, `${label}, frame ${i}: shown`).toBe(true));
	}
}
