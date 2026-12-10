import { on } from 'svelte/events';
import { seedVelocity, springEasing, swipeSpring as shape } from '../../motion/spring.js';
import { milliseconds } from '../../motion/time.js';
import type { DialogSide } from './types.js';

/** Pixels the pointer moves before a press counts as a drag rather than a tap or a scroll. */
const slop = 8;
/** Share of the sheet's size a drag passes for its release to close the sheet. */
const share = 0.25;
/** Pixels per millisecond toward the edge at which a release closes the sheet at any distance. */
const flick = 0.5;
/** Milliseconds the pointer rests before a release for the sheet to leave it at no speed. */
const rest = 80;
/** The fastest pointer, in pixels per millisecond, that seeds a spring. */
const fastest = 4;
/** Pixels a drag away from the edge moves the sheet, at most. */
const give = 6;

/** Controls that take text entry, range dragging, or their own pointer capture. */
const controls = [
	'input',
	'select',
	'textarea',
	...[
		'combobox',
		'scrollbar',
		'searchbox',
		'separator',
		'slider',
		'spinbutton',
		'switch',
		'textbox'
	].map((role) => `[role='${role}']`),
	// A ScrollArea scrollbar and a SortableList handle have no role and take the pointer themselves.
	'[data-slot="scroll-area-scrollbar"]',
	'[data-slot="sortable-list-handle"]',
	'[draggable="true"]'
].join(', ');

/** Tap controls where a mouse drag moves the sheet instead of selecting their label text. */
const tapControls = [
	'a[href]',
	'button',
	...[
		'button',
		'link',
		'menuitem',
		'menuitemcheckbox',
		'menuitemradio',
		'option',
		'tab',
		'treeitem'
	].map((role) => `[role='${role}']`)
].join(', ');

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Whether the point is on a line of text right inside the element, where a mouse selects. */
function onText(element: Element, x: number, y: number) {
	const range = document.createRange();
	for (const child of element.childNodes) {
		if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue;
		range.selectNodeContents(child);
		for (const box of range.getClientRects()) {
			if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return true;
		}
	}
	return false;
}

/**
 * Whether an element from `target` up to `node` scrolls along the axis and is not yet at the edge
 * a pointer moving `along` pixels would scroll it toward.
 */
function scrolls(target: Element, node: Element, vertical: boolean, along: number) {
	for (let element: Element | null = target; element; element = element.parentElement) {
		const style = getComputedStyle(element);
		const overflow = vertical ? style.overflowY : style.overflowX;
		const max = vertical
			? element.scrollHeight - element.clientHeight
			: element.scrollWidth - element.clientWidth;
		if ((overflow === 'auto' || overflow === 'scroll') && max >= 1) {
			// A right-to-left row scrolls from 0 at its start to `-max`; this counts from the left.
			const at = vertical
				? element.scrollTop
				: element.scrollLeft + (style.direction === 'rtl' ? max : 0);
			if (along > 0 ? at > 0.5 : at < max - 0.5) return true;
		}
		if (element === node) break;
	}
	return false;
}

export interface SheetSwipeOptions {
	/** The edge the sheet closes toward, or undefined when it does not swipe. */
	readonly side: DialogSide | undefined;
	/** Whether a press can start a drag: the sheet is open and the press is on it. */
	ready(node: HTMLDialogElement, event: PointerEvent): boolean;
	/** Asks the dialog to close, and returns whether it closed. */
	close(): boolean;
}

/** The axis a drag moves the sheet along, from the drag that last moved it. */
interface Axis {
	vertical: boolean;
	/** 1 when the sheet closes toward larger coordinates, -1 toward smaller ones. */
	sign: number;
	/** The sheet's size along the axis, in pixels. */
	size: number;
}

/** One pointer press on the sheet, from the press to the release. */
interface Gesture {
	pointerId: number;
	target: Element;
	/** Whether the press is on text, where a mouse selects and a long touch can. */
	text: boolean;
	/** The pointer at the press. */
	x: number;
	y: number;
	/** Set once the press is a drag. */
	drag: Drag | null;
}

interface Drag {
	/** The pointer's coordinate along the axis when the drag started, with the sheet at rest. */
	origin: number;
	/** The pointer's coordinate when it last moved, and the time stamp of that move. */
	at: number;
	time: number;
	/** The pointer's speed toward the edge in pixels per millisecond, averaged over its last moves. */
	speed: number;
}

/**
 * Swipe to close for a sheet. A drag moves the sheet toward its edge with the pointer, and away
 * from it a few pixels at most, with the backdrop fading as it goes. A release past a share of its
 * size, or a flick toward the edge, closes it; any other release springs it back. Either way the
 * sheet's transition starts from where the drag left it, with an easing that springs off at the
 * pointer's speed: `settleEasing` while the sheet stays open, `exitEasing` once it closes.
 */
export class SheetSwipe {
	readonly #options: SheetSwipeOptions;
	/** The sheet's `translate` while a drag moves it. */
	translate: string | null = $state(null);
	/** The backdrop's opacity while a drag moves the sheet, from 1 at rest to 0 at the edge. */
	fade: number | null = $state(null);
	/** Whether a drag moves the sheet, which then follows the pointer with no transition. */
	dragging = $state(false);
	/** The easing of the settle after a release that keeps the sheet open, until the next drag. */
	settleEasing: string | null = $state(null);
	/** The easing of the exit after a release that closes the sheet, until it opens again. */
	exitEasing: string | null = $state(null);
	#node: HTMLDialogElement | null = null;
	#gesture: Gesture | null = null;
	#axis: Axis = { vertical: true, sign: 1, size: 1 };
	/** Pixels the sheet is moved toward its edge. */
	#offset = 0;
	/** Translate transitions of the sheet that run, such as its entry or a settle. */
	#moving = 0;
	/** Set by a release after a drag, until the click that follows it, if any, is stopped. */
	#swallow = false;

	constructor(options: SheetSwipeOptions) {
		this.#options = options;
	}

	#show(offset: number) {
		const { vertical, sign, size } = this.#axis;
		this.#offset = offset;
		const pixels = `${offset * sign}px`;
		this.translate = vertical ? `0 ${pixels}` : `${pixels} 0`;
		this.fade = 1 - clamp(offset / size, 0, 1);
	}

	/** Lets go of the sheet, which transitions from where it is to where its state puts it. */
	#letGo() {
		this.dragging = false;
		this.#offset = 0;
		this.translate = null;
		this.fade = null;
	}

	/** Puts the sheet back in its place, as the dialog opens. */
	reset() {
		this.#letGo();
		this.settleEasing = null;
		this.exitEasing = null;
	}

	/**
	 * Milliseconds of the sheet's transition to open or to close, 0 under reduced motion: the
	 * spring of a release is a `linear()` easing over that time.
	 */
	#time(node: HTMLDialogElement, closing: boolean) {
		const name = closing ? '--palta-dialog-exit-time' : '--palta-dialog-enter-time';
		return milliseconds(getComputedStyle(node).getPropertyValue(name)) || 0;
	}

	/**
	 * Springs the sheet back open from where it is, setting off at `speed` pixels per millisecond
	 * toward the edge. It stops at its place, and one pulled away from its edge moves no further
	 * away.
	 */
	#settle(node: HTMLDialogElement, speed: number) {
		const from = this.#offset;
		const velocity = seedVelocity(speed, this.#time(node, false), -from);
		this.settleEasing = springEasing(
			shape,
			clamp(velocity, from < 0 ? 0 : -Infinity, shape.frequency)
		);
		this.#letGo();
	}

	/** Ends the press, leaving the sheet where it is. */
	#release() {
		const gesture = this.#gesture;
		this.#gesture = null;
		if (gesture && this.#node?.hasPointerCapture(gesture.pointerId)) {
			this.#node.releasePointerCapture(gesture.pointerId);
		}
	}

	/**
	 * Called as the dialog starts closing. A drag stops, and the exit starts from where the sheet
	 * is.
	 */
	closing() {
		this.#release();
		this.#letGo();
	}

	#down = (event: PointerEvent) => {
		const node = event.currentTarget as HTMLDialogElement;
		this.#swallow = false;
		if (this.#gesture) {
			// A second pointer ends the drag. The same pointer pressing again lost its release, which
			// a descendant can stop before a drag captures the pointer, so this press starts afresh.
			const same = event.pointerId === this.#gesture.pointerId;
			this.#cancel(node);
			if (!same) return;
		}
		const target = event.target;
		if (
			!this.#options.side ||
			!event.isPrimary ||
			event.button !== 0 ||
			!(target instanceof Element) ||
			this.#moving > 0 ||
			!this.#options.ready(node, event)
		) {
			return;
		}
		const control = target.closest(controls);
		if (control && node.contains(control)) return;
		// A popover or nested dialog inside the sheet sits in its own layer; toasts swipe on their own.
		const layer = target.closest('[popover], [data-slot="toaster"], dialog');
		if (layer && layer !== node && node.contains(layer)) return;
		if (target instanceof HTMLElement && target.isContentEditable) return;
		const tap = target.closest(tapControls);
		const text = tap && node.contains(tap) ? false : onText(target, event.clientX, event.clientY);
		if (text && event.pointerType === 'mouse') return;
		this.#gesture = {
			pointerId: event.pointerId,
			target,
			text,
			x: event.clientX,
			y: event.clientY,
			drag: null
		};
	};

	/**
	 * Starts a drag once the pointer passes the slop along the axis, unless it moves across the
	 * axis, selects text, or scrolls an element inside the sheet.
	 */
	#start(gesture: Gesture, event: PointerEvent, node: HTMLDialogElement) {
		const dx = event.clientX - gesture.x;
		const dy = event.clientY - gesture.y;
		if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return null;
		const side = this.#options.side;
		const vertical = side === 'top' || side === 'bottom';
		const along = vertical ? dy : dx;
		if (
			!side ||
			Math.abs(along) <= Math.abs(vertical ? dx : dy) ||
			(gesture.text && !document.getSelection()?.isCollapsed) ||
			scrolls(gesture.target, node, vertical, along)
		) {
			this.#gesture = null;
			return null;
		}
		const ltr = !node.matches(':dir(rtl)');
		const sign = side === 'bottom' || side === 'right' || (side === 'end') === ltr ? 1 : -1;
		this.#axis = { vertical, sign, size: vertical ? node.offsetHeight : node.offsetWidth };
		this.settleEasing = null;
		this.dragging = true;
		try {
			node.setPointerCapture(event.pointerId);
		} catch {
			// Only an active pointer can be captured, which the one of a dispatched event may not be.
		}
		const at = vertical ? event.clientY : event.clientX;
		gesture.drag = { origin: at, at, time: event.timeStamp, speed: 0 };
		return gesture.drag;
	}

	#move = (event: PointerEvent) => {
		const gesture = this.#gesture;
		const node = event.currentTarget as HTMLDialogElement;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		const drag = gesture.drag ?? this.#start(gesture, event, node);
		if (!drag) return;
		const { vertical, sign } = this.#axis;
		const at = vertical ? event.clientY : event.clientX;
		const elapsed = event.timeStamp - drag.time;
		if (elapsed > 0) {
			const speed = ((at - drag.at) * sign) / elapsed;
			drag.speed = clamp((drag.speed + speed) / 2, -fastest, fastest);
		}
		drag.at = at;
		drag.time = event.timeStamp;
		const offset = (at - drag.origin) * sign;
		this.#show(offset >= 0 ? offset : offset / (1 - offset / give));
	};

	#up = (event: PointerEvent) => {
		const gesture = this.#gesture;
		const node = event.currentTarget as HTMLDialogElement;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		this.#release();
		const drag = gesture.drag;
		if (!drag) return;
		// The click that follows the release would land on whatever is under the pointer.
		this.#swallow = true;
		const speed = event.timeStamp - drag.time > rest ? 0 : drag.speed;
		if (this.#offset <= this.#axis.size * share && speed <= flick) {
			this.#settle(node, speed);
			return;
		}
		const distance = this.#axis.size - this.#offset;
		this.exitEasing = springEasing(
			shape,
			Math.max(seedVelocity(Math.max(speed, 0), this.#time(node, true), distance), 0)
		);
		if (this.#options.close()) return;
		// The dialog is held open from outside, so the sheet goes back.
		this.exitEasing = null;
		this.#settle(node, 0);
	};

	#cancel = (node: HTMLDialogElement) => {
		const dragged = this.#gesture?.drag;
		this.#release();
		if (dragged) this.#settle(node, 0);
	};

	/** Counts the sheet's own `translate` transitions, which a drag waits for. */
	#transition = (event: TransitionEvent) => {
		if (event.target !== event.currentTarget || event.pseudoElement) return;
		if (event.propertyName !== 'translate') return;
		this.#moving = Math.max(this.#moving + (event.type === 'transitionrun' ? 1 : -1), 0);
	};

	attach = (node: HTMLDialogElement) => {
		this.#node = node;
		this.#moving = 0;
		const off = [
			on(node, 'pointerdown', this.#down),
			on(node, 'pointermove', this.#move),
			on(node, 'pointerup', this.#up),
			on(node, 'pointercancel', (event) => {
				if (event.pointerId === this.#gesture?.pointerId) this.#cancel(node);
			}),
			// With the page inert, every click lands in the dialog or on its backdrop. A key press
			// starts no drag, so the click it makes goes through.
			on(
				node,
				'click',
				(event) => {
					if (!this.#swallow) return;
					this.#swallow = false;
					event.preventDefault();
					event.stopImmediatePropagation();
				},
				{ capture: true }
			),
			on(node, 'keydown', () => {
				this.#swallow = false;
			}),
			on(node, 'transitionrun', this.#transition),
			on(node, 'transitionend', this.#transition),
			on(node, 'transitioncancel', this.#transition),
			// A touch that drags the sheet does not also scroll.
			on(
				node,
				'touchmove',
				(event) => {
					if (this.#gesture?.drag && event.cancelable) event.preventDefault();
				},
				{ passive: false }
			),
			// A mouse drag from a link moves the sheet instead of dragging the link's URL.
			on(node, 'dragstart', (event) => {
				if (this.#gesture) event.preventDefault();
			}),
			// A press off text starts no selection, so a drag from there moves only the sheet.
			on(node, 'selectstart', (event) => {
				if (this.#gesture && !this.#gesture.text) event.preventDefault();
			})
		];
		return () => {
			for (const stop of off) stop();
			this.#gesture = null;
			this.#swallow = false;
			if (this.#node === node) this.#node = null;
		};
	};
}
