/*
 * Thumb sizing, thumb placement, dragging, and wheel scrolling over a scrollbar adapted from
 * bits-ui 2.19.5, packages/bits-ui/src/lib/bits/scroll-area/scroll-area.svelte.ts
 * (https://github.com/huntabyte/bits-ui), which adapts the Radix UI ScrollArea
 * (https://github.com/radix-ui/primitives).
 *
 * Copyright (c) 2024 Hunter Johnston <https://github.com/huntabyte>
 * Copyright (c) 2024 Pavel Stianko <https://github.com/pavelstianko>
 * Copyright (c) 2024 CokaKoala <https://github.com/adriangonz97>
 * Copyright (c) 2022 WorkOS
 *
 * MIT License. The full notices are in THIRD_PARTY_NOTICES.
 */
import { on } from 'svelte/events';
import type { ScrollAreaType } from './types.js';

export type ScrollAreaAxis = 'x' | 'y';

export interface ScrollAreaOptions {
	readonly type: ScrollAreaType;
	readonly focusScroll: boolean;
}

/** Milliseconds without a scroll event after which scrolling counts as stopped. */
const scrollEndDelay = 100;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

interface Metrics {
	/** Largest scroll offset. */
	max: number;
	/** Scroll offset when the metrics were read. */
	position: number;
	/** Thumb length in pixels. */
	thumb: number;
	/** Distance the thumb travels. */
	range: number;
	/** Padding of the scrollbar before the track: the right one in a right-to-left horizontal bar. */
	inset: number;
	/** Right to left on the horizontal axis: `scrollLeft` runs from 0 at the start to `-max`. */
	rtl: boolean;
}

/** Pixels per unit of a wheel event that reports lines or pages. */
function wheelScale(event: WheelEvent, viewport: HTMLElement, vertical: boolean) {
	if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
		return vertical ? viewport.clientHeight : viewport.clientWidth;
	}
	if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
		const style = getComputedStyle(viewport);
		return parseFloat(style.lineHeight) || parseFloat(style.fontSize);
	}
	return 1;
}

class ScrollbarState {
	readonly axis: ScrollAreaAxis;
	readonly #area: ScrollAreaState;
	bar: HTMLElement | null = null;
	thumb: HTMLElement | null = null;
	/** The content is larger than the viewport on this axis. */
	overflows = $state(false);
	/** A mouse or pen pointer is over the scrollbar. */
	hovered = $state(false);
	/** Content lies beyond the start edge of the viewport on this axis. */
	before = $state(false);
	/** Content lies beyond the end edge of the viewport on this axis. */
	after = $state(false);
	#metrics: Metrics | null = null;
	/** Client coordinate of the start of the track while dragging. */
	#origin = 0;
	/** Distance from the start edge of the thumb to the pointer while dragging. */
	#grab: number | null = null;

	constructor(axis: ScrollAreaAxis, area: ScrollAreaState) {
		this.axis = axis;
		this.#area = area;
	}

	/** Reads the sizes and writes nothing, so every scrollbar reads before any of them writes. */
	read(viewport: HTMLElement, rtl: boolean): Metrics | null {
		const { bar, thumb } = this;
		if (!bar || !thumb) return null;
		const vertical = this.axis === 'y';
		rtl = rtl && !vertical;
		const barStyle = getComputedStyle(bar);
		const thumbStyle = getComputedStyle(thumb);
		const viewportSize = vertical ? viewport.clientHeight : viewport.clientWidth;
		const contentSize = vertical ? viewport.scrollHeight : viewport.scrollWidth;
		const start = parseFloat(
			vertical ? barStyle.paddingTop : rtl ? barStyle.paddingRight : barStyle.paddingLeft
		);
		const end = parseFloat(
			vertical ? barStyle.paddingBottom : rtl ? barStyle.paddingLeft : barStyle.paddingRight
		);
		const track = Math.max((vertical ? bar.clientHeight : bar.clientWidth) - start - end, 0);
		const minimum = parseFloat(vertical ? thumbStyle.minHeight : thumbStyle.minWidth) || 0;
		const length =
			contentSize > 0
				? clamp((track * viewportSize) / contentSize, Math.min(minimum, track), track)
				: track;
		return {
			max: Math.max(contentSize - viewportSize, 0),
			position: vertical ? viewport.scrollTop : viewport.scrollLeft,
			thumb: length,
			range: track - length,
			inset: start,
			rtl
		};
	}

	apply(metrics: Metrics | null) {
		this.#metrics = metrics;
		this.overflows = metrics !== null && metrics.max > 0;
		if (!metrics || !this.thumb) {
			this.before = this.after = false;
			return;
		}
		this.thumb.style[this.axis === 'y' ? 'height' : 'width'] = `${metrics.thumb}px`;
		this.#place(metrics.position);
	}

	/** Moves the thumb to the scroll offset of the viewport. Reads nothing else. */
	follow(viewport: HTMLElement) {
		if (this.#metrics) this.#place(this.axis === 'y' ? viewport.scrollTop : viewport.scrollLeft);
	}

	#place(position: number) {
		const metrics = this.#metrics;
		if (!metrics || !this.thumb) return;
		const ratio =
			metrics.max === 0
				? 0
				: metrics.rtl
					? clamp(position / metrics.max, -1, 0)
					: clamp(position / metrics.max, 0, 1);
		const offset = ratio * metrics.range;
		this.thumb.style.translate = this.axis === 'y' ? `0 ${offset}px` : `${offset}px 0`;
		// Scroll offsets can be fractional and stop just short of the end.
		const travelled = Math.abs(position);
		this.before = travelled >= 1;
		this.after = metrics.max - travelled >= 1;
	}

	/** Distance along the axis from `edge`, measured toward the end of the track. */
	#distance(event: PointerEvent, edge: number) {
		if (this.axis === 'y') return event.clientY - edge;
		return this.#metrics?.rtl ? edge - event.clientX : event.clientX - edge;
	}

	#start = (event: PointerEvent) => {
		const { bar, thumb } = this;
		const metrics = this.#metrics;
		const viewport = this.#area.viewport;
		if (event.button !== 0 || !bar || !thumb || !metrics || !viewport) return;
		event.preventDefault();
		bar.setPointerCapture(event.pointerId);
		const barRect = bar.getBoundingClientRect();
		this.#origin =
			this.axis === 'y'
				? barRect.top + metrics.inset
				: metrics.rtl
					? barRect.right - metrics.inset
					: barRect.left + metrics.inset;
		// A press on the track centers the thumb under the pointer, then drags it.
		if (event.target instanceof Node && thumb.contains(event.target)) {
			const thumbRect = thumb.getBoundingClientRect();
			const edge =
				this.axis === 'y' ? thumbRect.top : metrics.rtl ? thumbRect.right : thumbRect.left;
			this.#grab = this.#distance(event, edge);
		} else {
			this.#grab = metrics.thumb / 2;
		}
		this.#area.startDrag();
		this.#drag(event);
	};

	#move = (event: PointerEvent) => {
		if (this.#grab !== null) this.#drag(event);
	};

	#drag(event: PointerEvent) {
		const metrics = this.#metrics;
		const viewport = this.#area.viewport;
		if (!metrics || !viewport || this.#grab === null) return;
		const travelled = this.#distance(event, this.#origin) - this.#grab;
		const ratio = metrics.range > 0 ? clamp(travelled / metrics.range, 0, 1) : 0;
		const position = ratio * metrics.max;
		if (this.axis === 'y') viewport.scrollTop = position;
		else viewport.scrollLeft = metrics.rtl ? -position : position;
		// The scroll event fires on a later frame; placing the thumb now keeps it under the pointer.
		this.follow(viewport);
	}

	#end = () => {
		if (this.#grab === null) return;
		this.#grab = null;
		this.#area.endDrag();
	};

	// The scrollbar sits beside the viewport, not inside it, so a wheel over it would scroll the
	// page instead. A mouse wheel turns only vertically, so over the horizontal scrollbar it scrolls
	// sideways, toward the inline end when turned down. At the limit the event is left to the page.
	#wheel = (event: WheelEvent) => {
		const viewport = this.#area.viewport;
		if (!viewport || event.ctrlKey) return;
		const { scrollLeft, scrollTop } = viewport;
		if (this.axis === 'x' && event.deltaX === 0) {
			const forward = viewport.matches(':dir(rtl)') ? -1 : 1;
			viewport.scrollBy({
				left: event.deltaY * wheelScale(event, viewport, false) * forward,
				behavior: 'instant'
			});
		} else {
			const scale = wheelScale(event, viewport, this.axis === 'y');
			viewport.scrollBy({
				left: event.deltaX * scale,
				top: event.deltaY * scale,
				behavior: 'instant'
			});
		}
		if (viewport.scrollLeft !== scrollLeft || viewport.scrollTop !== scrollTop) {
			event.preventDefault();
		}
	};

	#enter = (event: PointerEvent) => {
		if (event.pointerType !== 'touch') this.hovered = true;
	};

	#leave = () => {
		this.hovered = false;
	};

	attachBar = (node: HTMLElement) => {
		this.bar = node;
		const stop = [
			this.#area.observe(node),
			on(node, 'pointerdown', this.#start),
			on(node, 'pointermove', this.#move),
			on(node, 'pointerup', this.#end),
			on(node, 'lostpointercapture', this.#end),
			on(node, 'pointerenter', this.#enter),
			on(node, 'pointerleave', this.#leave),
			on(node, 'wheel', this.#wheel, { passive: false })
		];
		return () => {
			this.#end();
			for (const fn of stop) fn();
			this.bar = null;
			this.hovered = false;
			this.apply(null);
		};
	};

	attachThumb = (node: HTMLElement) => {
		this.thumb = node;
		return () => {
			this.thumb = null;
		};
	};
}

/** Sizes and places the thumbs and decides when the scrollbars show. */
export class ScrollAreaState {
	readonly #options: ScrollAreaOptions;
	readonly scrollbars: Readonly<Record<ScrollAreaAxis, ScrollbarState>> = {
		x: new ScrollbarState('x', this),
		y: new ScrollbarState('y', this)
	};
	viewport: HTMLElement | null = null;
	#root: HTMLElement | null = null;
	#hovered = $state(false);
	#scrolling = $state(false);
	#dragging = $state(false);
	#scrollEnd: ReturnType<typeof setTimeout> | undefined;
	/** The animation frame queued to place the thumbs, 0 when none is queued. */
	#frame = 0;
	#observer: ResizeObserver | null = null;
	#observed = 0;
	#userSelect = '';
	/** A pointer press on the viewport is under way: the focus it gives does not scroll. */
	#pressed = false;

	readonly #active = $derived.by(() => {
		const { type } = this.#options;
		if (type === 'auto' || this.#dragging) return true;
		if (type === 'hover') return this.#hovered || this.#scrolling;
		return this.#scrolling || this.scrollbars.x.hovered || this.scrollbars.y.hovered;
	});

	constructor(options: ScrollAreaOptions) {
		this.#options = options;
	}

	/** Whether the scrollbar of `axis` shows. A hidden one stays on screen for the hide delay. */
	visible(axis: ScrollAreaAxis) {
		return this.#active && this.scrollbars[axis].overflows;
	}

	/** Observes the size of `node` until the returned function runs. */
	observe(node: Element) {
		this.#observer ??= new ResizeObserver(this.measure);
		this.#observer.observe(node);
		this.#observed += 1;
		return () => {
			this.#observer?.unobserve(node);
			this.#observed -= 1;
			if (this.#observed === 0) {
				this.#observer?.disconnect();
				this.#observer = null;
			}
		};
	}

	measure = () => {
		const viewport = this.viewport;
		if (!viewport) return;
		const rtl = viewport.matches(':dir(rtl)');
		const { x, y } = this.scrollbars;
		const metrics = [x.read(viewport, rtl), y.read(viewport, rtl)] as const;
		x.apply(metrics[0]);
		y.apply(metrics[1]);
	};

	startDrag() {
		this.#dragging = true;
		// Set at once, not on the next render: the press scrolls the viewport right after this.
		this.#root?.toggleAttribute('data-dragging', true);
		// Pointer capture does not stop text selection in Safari.
		this.#userSelect = document.body.style.webkitUserSelect;
		document.body.style.webkitUserSelect = 'none';
	}

	endDrag() {
		this.#dragging = false;
		this.#root?.toggleAttribute('data-dragging', false);
		document.body.style.webkitUserSelect = this.#userSelect;
	}

	// The thumbs move in an animation frame, which runs in the same rendering update as the scroll
	// event, so a thumb always shows the offset of the frame it is painted in. A style write in the
	// scroll event, before another scroll listener reads layout, stops scroll anchoring on the
	// viewport for good in WebKit.
	#scroll = () => {
		if (!this.viewport) return;
		this.#frame ||= requestAnimationFrame(this.#placeThumbs);
		this.#scrolling = true;
		clearTimeout(this.#scrollEnd);
		this.#scrollEnd = setTimeout(() => (this.#scrolling = false), scrollEndDelay);
	};

	#placeThumbs = () => {
		this.#frame = 0;
		const viewport = this.viewport;
		if (!viewport) return;
		this.scrollbars.x.follow(viewport);
		this.scrollbars.y.follow(viewport);
	};

	attachRoot = (node: HTMLElement) => {
		this.#root = node;
		const stop = [
			on(node, 'pointerenter', (event) => {
				if (event.pointerType !== 'touch') this.#hovered = true;
			}),
			on(node, 'pointerleave', () => (this.#hovered = false))
		];
		return () => {
			for (const fn of stop) fn();
			this.#hovered = false;
			if (this.#root === node) this.#root = null;
		};
	};

	/**
	 * Browsers scroll a focused element into view only when none of it shows, so a control the
	 * viewport shows in part keeps its ring cut. Its `scroll-margin` (scroll-area.css) leaves room
	 * for the ring. A `data-focus-scroll` group around it inside the viewport, such as a Field, has
	 * its last and then its first child scrolled into view before the control. The group itself is
	 * never the target: one taller than the viewport would hang past it and scroll the page.
	 */
	#focus = (event: FocusEvent) => {
		const pressed = this.#pressed;
		this.#pressed = false;
		const target = event.target;
		const viewport = this.viewport;
		if (pressed || !this.#options.focusScroll || !viewport) return;
		if (!(target instanceof Element) || target === viewport) return;
		if (!target.matches(':focus-visible')) return;
		const group = target.parentElement?.closest('[data-focus-scroll]');
		if (group && group !== viewport && viewport.contains(group)) {
			group.lastElementChild?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
			group.firstElementChild?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		}
		target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	};

	/**
	 * Cleared by the focus the press gives, the click or cancel that ends it, or a key press: a press
	 * released outside the viewport fires no click on it, and focus after a key is the keyboard's.
	 */
	#press = () => (this.#pressed = true);
	#release = () => (this.#pressed = false);

	attachViewport = (node: HTMLElement) => {
		this.viewport = node;
		const stop = [
			this.observe(node),
			on(node, 'scroll', this.#scroll, { passive: true }),
			on(node, 'focusin', this.#focus),
			on(node, 'pointerdown', this.#press, { capture: true }),
			on(node, 'click', this.#release),
			on(node, 'pointercancel', this.#release),
			on(node, 'keydown', this.#release, { capture: true })
		];
		return () => {
			for (const fn of stop) fn();
			clearTimeout(this.#scrollEnd);
			cancelAnimationFrame(this.#frame);
			this.#frame = 0;
			this.#scrolling = false;
			this.#pressed = false;
			if (this.viewport === node) this.viewport = null;
		};
	};

	attachContent = (node: HTMLElement) => this.observe(node);
}
