import { expect, type Locator, type Page } from '@playwright/test';
import type { Point } from './geometry.js';
import { between, type Frame } from './motion.js';

/**
 * How long the chips' motion takes in a motion test: long enough that a frame WebKit holds back
 * while Playwright delivers an input cannot hide a motion, and longer in WebKit, which draws few
 * frames on a loaded machine.
 */
export const chipMotionMs = (page: Page) =>
	page.context().browser()?.browserType().name() === 'webkit' ? 2000 : 800;

/** How long a recording runs on after the action that starts a chip motion. */
export const chipSettleMs = (page: Page) => chipMotionMs(page) + 700;

export interface ChipState {
	text: string;
	/** The chip's `data-leaving`, null while it stays. */
	leaving: string | null;
	/** How much of its Badge shows, in percent, through every opacity up to the box. */
	shown: number;
	/** Its Badge's top left corner, from the box's top left corner. */
	x: number;
	y: number;
}

export interface ChipFrame {
	height: number;
	/** Where the field's text starts, from the box's top left corner. */
	fieldX: number;
	fieldY: number;
	/** The space from the box's bottom edge to the next element in flow after it. */
	below: number | null;
	/** Whether a chip or the field reaches past the box's top or bottom edge. */
	overflowing: boolean;
	/** Whether the box clips what reaches past it. */
	clips: boolean;
	/** The `role` of the chips' `<ul>`, null while there is none. */
	listRole: string | null;
	/** Whether `markLeft` ran: the pointer left the box. */
	left: boolean;
	chips: ChipState[];
}

/** Set by `markLeft`. */
type LeftWindow = Window & { __chipsLeft?: boolean };

/**
 * A `measure` for `record` on the box of a chip field. Runs in the page, so it uses nothing but
 * its argument and browser globals.
 */
export const chipFrame = (el: Element): ChipFrame => {
	const box = el.getBoundingClientRect();
	const opacity = (node: Element) => {
		let value = 1;
		for (let n: Element | null = node; n && n !== el; n = n.parentElement)
			value *= Number(getComputedStyle(n).opacity);
		return value * 100;
	};
	const parts: DOMRect[] = [];
	const chips = [...el.querySelectorAll('li')].map((li) => {
		const badge = li.querySelector('[data-slot="badge"]') ?? li;
		const r = badge.getBoundingClientRect();
		const leaving = li.getAttribute('data-leaving');
		if (leaving === null) parts.push(r);
		return {
			text: (li.querySelector('[data-slot$="-text"]')?.textContent ?? '').trim(),
			leaving,
			shown: li.checkVisibility({ visibilityProperty: true }) ? opacity(badge) : 0,
			x: r.left - box.left,
			y: r.top - box.top
		};
	});
	const input = el.querySelector('input');
	if (!input) throw new Error('the box holds no field');
	const s = getComputedStyle(input);
	const r = input.getBoundingClientRect();
	parts.push(r);
	const fieldX =
		s.direction === 'rtl'
			? r.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth) - box.left
			: r.left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth) - box.left;
	let next: Element | null = null;
	for (let n: Element | null = el; n && !next; n = n.parentElement) {
		for (let sibling = n.nextElementSibling; sibling; sibling = sibling.nextElementSibling) {
			const position = getComputedStyle(sibling).position;
			if (position === 'absolute' || position === 'fixed') continue;
			if (sibling.getBoundingClientRect().height === 0) continue;
			next = sibling;
			break;
		}
	}
	const overflow = getComputedStyle(el).overflowY;
	return {
		height: box.height,
		fieldX,
		fieldY: r.top - box.top,
		below: next ? next.getBoundingClientRect().top - box.bottom : null,
		overflowing: parts.some((p) => p.bottom > box.bottom + 0.5 || p.top < box.top - 0.5),
		clips: overflow === 'clip' || overflow === 'hidden',
		listRole: el.querySelector('ul')?.getAttribute('role') ?? null,
		left: (window as LeftWindow).__chipsLeft === true,
		chips
	};
};

/** Marks the frames `chipFrame` measures from now on as after the pointer left the box. */
export const markLeft = (page: Page) =>
	page.evaluate(() => {
		(window as LeftWindow).__chipsLeft = true;
	});

/** The states of the chip with `text` in each frame, null where it is not in the page. */
export const chipIn = (frames: Frame<ChipFrame>[], text: string) =>
	frames.map((f) => f.value.chips.find((chip) => chip.text === text) ?? null);

/** The states that are not null. */
export const present = (states: (ChipState | null)[]) =>
	states.filter((chip): chip is ChipState => chip !== null);

/** The states of the chip with `text` in the frames that hold it while it stays. */
export const staying = (frames: Frame<ChipFrame>[], text: string) =>
	chipIn(frames, text).filter((chip): chip is ChipState => chip !== null && chip.leaving === null);

/**
 * Fails on a point 2px or more off the straight path from the first point to the last, before
 * its start, past its end, or back along it from the farthest point reached before it.
 */
export function expectOnPath(points: Point[], label: string) {
	const from = points[0];
	const to = points[points.length - 1];
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const length = Math.hypot(dx, dy);
	let reached = 0;
	points.forEach((p, i) => {
		const rx = p.x - from.x;
		const ry = p.y - from.y;
		if (length < 0.5) {
			expect(Math.hypot(rx, ry), `${label}, frame ${i}, off its place`).toBeLessThan(2);
			return;
		}
		const along = (rx * dx + ry * dy) / length;
		const off = Math.abs(rx * dy - ry * dx) / length;
		expect(off, `${label}, frame ${i}, beside its path`).toBeLessThan(2);
		expect(along, `${label}, frame ${i}, before its start`).toBeGreaterThan(-2);
		expect(along, `${label}, frame ${i}, past its end`).toBeLessThan(length + 2);
		expect(along, `${label}, frame ${i}, back along its path`).toBeGreaterThan(reached - 2);
		reached = Math.max(reached, along);
	});
}

/**
 * Fails unless every chip that stays in all frames, and the field's text start, keep to their
 * paths, and each that moves 2px or more passes through more than two frames on the way.
 */
export function expectMovesOnPaths(frames: Frame<ChipFrame>[]) {
	const texts = frames[0].value.chips.filter((c) => c.leaving === null).map((c) => c.text);
	const tracks: [string, Point[]][] = [
		['the field', frames.map((f) => ({ x: f.value.fieldX, y: f.value.fieldY }))]
	];
	for (const text of texts) {
		const states = chipIn(frames, text);
		if (states.every((chip): chip is ChipState => chip !== null && chip.leaving === null))
			tracks.push([text, states]);
	}
	for (const [label, points] of tracks) {
		expectOnPath(points, label);
		const from = points[0];
		const to = points[points.length - 1];
		const length = Math.hypot(to.x - from.x, to.y - from.y);
		if (length < 2) continue;
		const along = points.map(
			(p) => ((p.x - from.x) * (to.x - from.x) + (p.y - from.y) * (to.y - from.y)) / length
		);
		expect(between(along, 0, length).length, `${label}: frames on its way`).toBeGreaterThan(2);
	}
}

/** Fails unless the box clips in every frame where a chip or the field reaches past it. */
export function expectClipped(frames: Frame<ChipFrame>[]) {
	expect(
		frames.filter((f) => f.value.overflowing && !f.value.clips).map((f) => Math.round(f.t)),
		'frames with a part past the box, unclipped'
	).toEqual([]);
}

/** Fails unless the next element after the box keeps its distance from the box in every frame. */
export function expectPageFollows(frames: Frame<ChipFrame>[]) {
	const below = frames.map((f) => f.value.below);
	expect(below[0], 'an element after the box').not.toBeNull();
	expect(
		below.filter((b) => b === null || Math.abs(b - below[0]!) > 1),
		'frames where the page under the box moved apart from its edge'
	).toEqual([]);
}

export interface ListFrame {
	boxBottom: number;
	listTop: number;
}

type ListWindow = Window & { __listFrames?: ListFrame[]; __listStop?: () => void };

/**
 * From now until `stopWatchingList`, reads the box and the placed list in a `ResizeObserver` on
 * the box. Created after the list opened, it runs after the placement's own observer in each
 * frame, so it reads the place the list paints at. Resolves once the first reading, of the box
 * as it is now, is in.
 */
export const watchList = async (box: Locator, list: Locator) =>
	box.evaluate(
		(el, node) =>
			new Promise<void>((resolve) => {
				const w = window as ListWindow;
				const frames: ListFrame[] = [];
				w.__listFrames = frames;
				const observer = new ResizeObserver(() => {
					const b = el.getBoundingClientRect();
					const l = (node as Element).getBoundingClientRect();
					frames.push({ boxBottom: b.bottom, listTop: l.top });
					resolve();
				});
				observer.observe(el);
				w.__listStop = () => observer.disconnect();
			}),
		await list.elementHandle()
	);

export const stopWatchingList = (page: Page) =>
	page.evaluate(() => {
		const w = window as ListWindow;
		w.__listStop?.();
		return w.__listFrames ?? [];
	});

/** Moves the mouse to the top left corner of the page, away from every chip field. */
export const parkMouse = (page: Page) => page.mouse.move(1, 1);

export interface HandoverFrame {
	/** How much the field shows the typed text, 0 to 1: its opacity while its value holds it. */
	field: number;
	/**
	 * The most any element in the box outside the field and the chips, whose own text is the typed
	 * text, shows it.
	 */
	hint: number;
	/** How much the chip of the label shows, while it stays. */
	chip: number;
}

type HandoverWindow = Window & {
	__chipsHandover?: { typed: string; label: string; ownText: (node: Element) => string };
};

/**
 * Names the typed text and the label of its chip for `handoverFrame` and `baselineFrame`, which
 * take as the hint of the text the element outside the field and the chips whose own text nodes
 * hold it.
 */
export const watchHandover = (page: Page, typed: string, label: string) =>
	page.evaluate(
		(words) => {
			const ownText = (node: Element) =>
				[...node.childNodes]
					.filter((child) => child.nodeType === Node.TEXT_NODE)
					.map((child) => child.textContent)
					.join('')
					.trim();
			(window as HandoverWindow).__chipsHandover = { ...words, ownText };
		},
		{ typed, label }
	);

/**
 * A `measure` for `record` on the box of a chip field: what shows of the text named by
 * `watchHandover`, in the field or anywhere else in the box, and of its chip.
 */
export const handoverFrame = (el: Element): HandoverFrame => {
	const words = (window as HandoverWindow).__chipsHandover;
	if (!words) throw new Error('watchHandover did not run');
	const shown = (node: Element) => {
		if (!node.checkVisibility({ visibilityProperty: true })) return 0;
		let value = 1;
		for (let n: Element | null = node; n && n !== el; n = n.parentElement)
			value *= Number(getComputedStyle(n).opacity);
		return value;
	};
	const input = el.querySelector('input');
	if (!input) throw new Error('the box holds no field');
	let hint = 0;
	for (const node of el.querySelectorAll('*')) {
		if (node === input || node.closest('li')) continue;
		if (words.ownText(node) === words.typed) hint = Math.max(hint, shown(node));
	}
	const chip = [...el.querySelectorAll('li')].find(
		(li) =>
			li.getAttribute('data-leaving') === null &&
			li.querySelector('[data-slot$="-text"]')?.textContent?.trim() === words.label
	);
	return {
		field: input.value.includes(words.typed) ? shown(input) : 0,
		hint,
		chip: chip ? shown(chip.querySelector('[data-slot="badge"]') ?? chip) : 0
	};
};

/**
 * Fails unless, from the frame where the field lost the typed text until its chip shows in full,
 * the text or the chip shows in every frame: in the first, the text near full opacity, and in
 * every one, the two together near 1.
 */
export function expectHandover(frames: Frame<HandoverFrame>[], label: string) {
	const commit = frames.findIndex((f) => f.value.field === 0);
	expect(commit, `${label}: the field gave up the text`).toBeGreaterThan(0);
	const arrived = frames.findIndex((f, i) => i >= commit && f.value.chip > 0.99);
	expect(arrived, `${label}: the chip shows in full`).toBeGreaterThan(commit);
	const text = (f: Frame<HandoverFrame>) => Math.max(f.value.field, f.value.hint);
	expect(
		text(frames[commit]),
		`${label}: the text in the first frame without it in the field`
	).toBeGreaterThan(0.85);
	expect(
		frames
			.slice(commit, arrived + 1)
			.filter((f) => text(f) + f.value.chip < 0.85)
			.map(
				(f) => `${Math.round(f.t)}ms: text ${text(f).toFixed(2)}, chip ${f.value.chip.toFixed(2)}`
			),
		`${label}: frames that show little of either`
	).toEqual([]);
}

export interface PlaceholderFrame {
	/** Whether the box holds a chip, leaving ones included. */
	chips: boolean;
	/** Whether the placeholder paints: the field has one and holds no text. */
	paints: boolean;
	/** The alpha of the field's placeholder color, 0 to 1. */
	alpha: number;
}

/** A `measure` for `record` on the box of a chip field: its chips and its placeholder's alpha. */
export const placeholderFrame = (el: Element): PlaceholderFrame => {
	const input = el.querySelector('input');
	if (!input) throw new Error('the box holds no field');
	const color = getComputedStyle(input, '::placeholder').color;
	const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
	const rgba = color.match(/^rgba\(([^)]+)\)$/);
	const alpha = slash
		? Number(slash[1]) / (slash[2] ? 100 : 1)
		: rgba
			? Number(rgba[1].split(/[\s,]+/).filter(Boolean)[3] ?? 1)
			: color === 'transparent'
				? 0
				: 1;
	return {
		chips: el.querySelector('li') !== null,
		paints: input.hasAttribute('placeholder') && input.value === '',
		alpha
	};
};

/**
 * Fails unless the placeholder stays clear in the frames it paints while a chip is in the box,
 * and then fades in over more than two frames.
 */
export function expectPlaceholderWaits(frames: Frame<PlaceholderFrame>[], label: string) {
	const gone = frames.findIndex((f) => !f.value.chips);
	expect(gone, `${label}: the last chip left the page`).toBeGreaterThan(0);
	expect(
		frames
			.slice(0, gone)
			.filter((f) => f.value.paints && f.value.alpha > 0.05)
			.map((f) => `${Math.round(f.t)}ms: ${f.value.alpha.toFixed(2)}`),
		`${label}: frames with the placeholder over a chip`
	).toEqual([]);
	const after = frames
		.slice(gone)
		.filter((f) => f.value.paints)
		.map((f) => f.value.alpha);
	const full = after[after.length - 1];
	expect(full, `${label}: the placeholder shows at the end`).toBeGreaterThan(0.3);
	expect(between(after, 0, full, 0.05).length, `${label}: frames fading in`).toBeGreaterThan(2);
}

export interface BaselineFrame {
	/** The text baselines of the hint and of the chip of the label, null while either is absent. */
	hint: number | null;
	chip: number | null;
}

/**
 * A `measure` for `record` on the box of a chip field: the text baselines of the hint of the text
 * named by `watchHandover` and of its chip. Each gets an empty inline-block at the end of its
 * text, whose bottom edge sits on the baseline.
 */
export const baselineFrame = (el: Element): BaselineFrame => {
	const words = (window as HandoverWindow).__chipsHandover;
	if (!words) throw new Error('watchHandover did not run');
	const marker = '[data-test-baseline]';
	const baseline = (node: Element) => {
		let mark = node.querySelector(`:scope > ${marker}`);
		if (!mark) {
			mark = document.createElement('span');
			mark.setAttribute('data-test-baseline', '');
			(mark as HTMLElement).style.cssText =
				'display: inline-block; inline-size: 0; block-size: 0; vertical-align: baseline';
			node.append(mark);
		}
		return mark.getBoundingClientRect().bottom;
	};
	let hint: Element | null = null;
	for (const node of el.querySelectorAll('*')) {
		if (node.matches('input') || node.closest('li')) continue;
		if (!node.checkVisibility({ visibilityProperty: true })) continue;
		if (words.ownText(node) === words.typed) hint = node;
	}
	const text = [...el.querySelectorAll('li')]
		.filter((li) => li.getAttribute('data-leaving') === null)
		.map((li) => li.querySelector('[data-slot$="-text"]'))
		.find((node) => node?.textContent?.trim() === words.label);
	return { hint: hint ? baseline(hint) : null, chip: text ? baseline(text) : null };
};
