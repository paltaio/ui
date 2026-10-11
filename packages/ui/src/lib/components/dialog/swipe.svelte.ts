import { on } from 'svelte/events';
import { seedVelocity, springEasing, springOffset, type SpringShape } from '../../motion/spring.js';
import { milliseconds } from '../../motion/time.js';
import type { DialogSide } from './types.js';

/** The spring of the settle back and of the close. Critically damped, so neither passes its goal. */
const shape: SpringShape = { damping: 1, frequency: 9 };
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

/** Elements a press works on, which a drag does not start from. */
const interactive = [
	'a[href]',
	'button',
	'input',
	'select',
	'textarea',
	...[
		'button',
		'checkbox',
		'combobox',
		'link',
		'menuitem',
		'menuitemcheckbox',
		'menuitemradio',
		'option',
		'radio',
		'scrollbar',
		'searchbox',
		'separator',
		'slider',
		'spinbutton',
		'switch',
		'tab',
		'textbox',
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
	/** Whether a press can start a drag: the sheet is open and still, and the press is on it. */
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
	/** The pointer's coordinate along the axis when the drag started, and the offset then. */
	origin: number;
	base: number;
	/** The pointer's coordinate when it last moved, and the time stamp of that move. */
	at: number;
	time: number;
	/** The pointer's speed toward the edge in pixels per millisecond, averaged over its last moves. */
	speed: number;
}

/**
 * Swipe to close for a sheet. A drag moves the sheet toward its edge with the pointer, and away
 * from it a few pixels at most, with the backdrop fading as it goes. A release past a share of its
 * size, or a flick toward the edge, closes it; any other release springs it back. The close
 * continues from where the sheet is, at the pointer's speed: its exit animation starts from the
 * offset, and `closing` gives it a spring.
 */
export class SheetSwipe {
	readonly #options: SheetSwipeOptions;
	/** The sheet's `translate`, while a drag or the settle after it moves the sheet. */
	translate: string | null = $state(null);
	/** The backdrop's opacity, from 1 with the sheet open to 0 at the edge. */
	fade: number | null = $state(null);
	/**
	 * Whether a release closed the sheet. Its exit then follows the spring set on its animations
	 * alone, so the keyframes have to run linear.
	 */
	released = $state(false);
	#node: HTMLDialogElement | null = null;
	#gesture: Gesture | null = null;
	#axis: Axis = { vertical: true, sign: 1, size: 1 };
	/** Pixels the sheet is moved toward its edge. */
	#offset = 0;
	#frame = 0;
	/** The pointer's speed at a release that closes the sheet, which its exit starts at. */
	#thrown: number | null = null;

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

	#stop() {
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
	}

	/** Puts the sheet back in its place at once. */
	reset() {
		this.#stop();
		this.#thrown = null;
		this.released = false;
		this.#offset = 0;
		this.translate = null;
		this.fade = null;
	}

	/** Springs the sheet back open from where it is, starting at `speed` pixels per millisecond. */
	#settle(speed: number) {
		const node = this.#node;
		const from = this.#offset;
		const duration = node
			? milliseconds(getComputedStyle(node).getPropertyValue('--palta-dialog-settle'))
			: 0;
		if (!(duration > 0) || Math.abs(from) < 0.5) {
			this.reset();
			return;
		}
		// The sheet stops at its place, and one pulled away from its edge moves no further away.
		const low = Math.min(from, 0);
		const velocity = speed * duration;
		const start = performance.now();
		const step = (now: number) => {
			const t = Math.max(now - start, 0) / duration;
			if (t >= 1) {
				this.reset();
				return;
			}
			this.#show(Math.max(springOffset(shape, from, velocity, t).offset, low));
			this.#frame = requestAnimationFrame(step);
		};
		this.#stop();
		this.#frame = requestAnimationFrame(step);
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
	 * Called as the dialog starts closing, with its exit animations. A drag or a settle stops where
	 * the sheet is, which the exit starts from; after a release that closed the sheet, the exit
	 * follows the spring at the pointer's speed.
	 */
	closing(animations: Animation[]) {
		this.#stop();
		this.#release();
		const speed = this.#thrown;
		this.#thrown = null;
		if (speed === null) return;
		const distance = this.#axis.size - this.#offset;
		for (const animation of animations) {
			const duration = Number(animation.effect?.getComputedTiming().duration);
			if (!(duration > 0)) continue;
			const velocity = seedVelocity(speed, duration, distance);
			animation.effect?.updateTiming({ easing: springEasing(shape, velocity) });
		}
	}

	#down = (event: PointerEvent) => {
		const node = event.currentTarget as HTMLDialogElement;
		if (this.#gesture) {
			// A second pointer ends the drag. The same pointer pressing again lost its release, which
			// a descendant can stop before a drag captures the pointer, so this press starts afresh.
			const same = event.pointerId === this.#gesture.pointerId;
			this.#cancel();
			if (!same) return;
		}
		const target = event.target;
		if (
			!this.#options.side ||
			!event.isPrimary ||
			event.button !== 0 ||
			!(target instanceof Element) ||
			!this.#options.ready(node, event)
		) {
			return;
		}
		const control = target.closest(interactive);
		if (control && node.contains(control)) return;
		if (target instanceof HTMLElement && target.isContentEditable) return;
		const text = onText(target, event.clientX, event.clientY);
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
		const ltr = getComputedStyle(node).direction !== 'rtl';
		const sign = side === 'bottom' || side === 'right' || (side === 'end') === ltr ? 1 : -1;
		this.#axis = { vertical, sign, size: vertical ? node.offsetHeight : node.offsetWidth };
		this.#stop();
		try {
			node.setPointerCapture(event.pointerId);
		} catch {
			// Only an active pointer can be captured, which the one of a dispatched event may not be.
		}
		const at = vertical ? event.clientY : event.clientX;
		gesture.drag = { origin: at, base: this.#offset, at, time: event.timeStamp, speed: 0 };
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
		const offset = drag.base + (at - drag.origin) * sign;
		this.#show(offset >= 0 ? offset : offset / (1 - offset / give));
	};

	#up = (event: PointerEvent) => {
		const gesture = this.#gesture;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		this.#release();
		const drag = gesture.drag;
		if (!drag) return;
		// The click that follows the release would land on whatever is under the pointer.
		const swallow = on(
			window,
			'click',
			(click) => {
				click.preventDefault();
				click.stopPropagation();
			},
			{ capture: true }
		);
		setTimeout(swallow);
		const speed = event.timeStamp - drag.time > rest ? 0 : drag.speed;
		if (this.#offset <= this.#axis.size * share && speed <= flick) {
			this.#settle(speed);
			return;
		}
		this.#thrown = Math.max(speed, 0);
		this.released = true;
		if (this.#options.close()) return;
		// The dialog is held open from outside, so the sheet goes back.
		this.#thrown = null;
		this.released = false;
		this.#settle(0);
	};

	#cancel = () => {
		const dragged = this.#gesture?.drag;
		this.#release();
		if (dragged) this.#settle(0);
	};

	attach = (node: HTMLDialogElement) => {
		this.#node = node;
		const off = [
			on(node, 'pointerdown', this.#down),
			on(node, 'pointermove', this.#move),
			on(node, 'pointerup', this.#up),
			on(node, 'pointercancel', (event) => {
				if (event.pointerId === this.#gesture?.pointerId) this.#cancel();
			}),
			// A touch that drags the sheet does not also scroll.
			on(
				node,
				'touchmove',
				(event) => {
					if (this.#gesture?.drag && event.cancelable) event.preventDefault();
				},
				{ passive: false }
			),
			// A press off text starts no selection, so a drag from there moves only the sheet.
			on(node, 'selectstart', (event) => {
				if (this.#gesture && !this.#gesture.text) event.preventDefault();
			})
		];
		return () => {
			for (const stop of off) stop();
			this.#stop();
			this.#gesture = null;
			if (this.#node === node) this.#node = null;
		};
	};
}
