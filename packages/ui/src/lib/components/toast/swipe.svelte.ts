import { on } from 'svelte/events';
import { SvelteMap } from 'svelte/reactivity';
import { seedVelocity, springEasing, swipeSpring } from '../../motion/spring.js';
import { milliseconds } from '../../motion/time.js';

/** Pixels the finger moves before a press counts as a swipe rather than a tap or a scroll. */
const slop = 8;
/** Share of the toast's width a swipe passes for its release to close the toast. */
const share = 0.25;
/** Pixels per millisecond toward the end edge at which a release closes the toast from anywhere. */
const flick = 0.5;
/** Milliseconds the finger rests before a release for the toast to leave it at no speed. */
const rest = 80;
/** The fastest finger, in pixels per millisecond, that seeds a spring. */
const fastest = 4;
/** Pixels a swipe toward the start edge moves the toast, at most. */
const give = 6;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export interface ToastSwipeOptions {
	/** Whether a swipe can start on the toast. */
	swipeable(id: number): boolean;
	close(id: number): void;
}

/** How a swiped toast leaves: toward which side, and the easing of its slide. */
export interface SwipeOut {
	/** 1 when the end edge is the right one, -1 when it is the left one. */
	to: number;
	easing: string;
}

/** One finger on one toast, from the press to the release. */
interface Gesture {
	id: number;
	node: HTMLElement;
	pointerId: number;
	x: number;
	y: number;
	drag: Drag | null;
}

interface Drag {
	/** 1 when the end edge is the right one, -1 when it is the left one. */
	sign: number;
	/** The toast's width in pixels. */
	width: number;
	/** The finger's x when the swipe started. */
	origin: number;
	/** The finger's x when it last moved, and the time stamp of that move. */
	at: number;
	time: number;
	/** The finger's speed toward the end edge in pixels per millisecond, over its last moves. */
	speed: number;
	/** Pixels the finger is past the origin toward the end edge. */
	offset: number;
}

/**
 * Swipe to dismiss for the toasts of one region, on touch. A swipe moves a toast toward the end
 * edge with the finger, and toward the start edge a few pixels at most. A release past a quarter
 * of its width, or a flick toward the end edge, closes it, and its exit slides on at the finger's
 * speed; any other release puts it back. A mouse drag selects text instead.
 */
export class ToastSwipe {
	readonly #options: ToastSwipeOptions;
	#gesture: Gesture | null = null;
	/** The toast a swipe drags, if any. */
	dragging: number | null = $state(null);
	/** Toasts a swipe closed, and how each leaves. */
	readonly out = new SvelteMap<number, SwipeOut>();

	constructor(options: ToastSwipeOptions) {
		this.#options = options;
	}

	/** Forgets a toast that left. */
	forget(id: number) {
		this.out.delete(id);
		if (this.#gesture?.id === id) this.#gesture = null;
		if (this.dragging === id) this.dragging = null;
	}

	/**
	 * Ends a swipe on a toast that closed while the finger held it: the toast stays where the finger
	 * left it, and its exit starts from there.
	 */
	stop(id: number) {
		const gesture = this.#gesture;
		if (gesture?.id !== id) return;
		this.#release(gesture);
	}

	#release(gesture: Gesture) {
		this.#gesture = null;
		this.dragging = null;
		if (gesture.node.hasPointerCapture(gesture.pointerId)) {
			gesture.node.releasePointerCapture(gesture.pointerId);
		}
	}

	#show(node: HTMLElement, drag: Drag) {
		const offset = drag.offset >= 0 ? drag.offset : drag.offset / (1 - drag.offset / give);
		node.style.setProperty('--palta-toast-swipe', `${offset * drag.sign}px`);
	}

	/** Puts the toast back: its `translate` transitions to its place. */
	#settle(gesture: Gesture) {
		this.#release(gesture);
		gesture.node.style.removeProperty('--palta-toast-swipe');
	}

	#down = (id: number, event: PointerEvent) => {
		const node = event.currentTarget as HTMLElement;
		if (this.#gesture?.drag) this.#settle(this.#gesture);
		else this.#gesture = null;
		const target = event.target;
		if (
			event.pointerType !== 'touch' ||
			!event.isPrimary ||
			event.button !== 0 ||
			!(target instanceof Element) ||
			target.closest('[data-slot="toast-close"]') ||
			!this.#options.swipeable(id)
		) {
			return;
		}
		this.#gesture = {
			id,
			node,
			pointerId: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			drag: null
		};
	};

	/** Starts the swipe once the finger passes the slop sideways, unless it moved up or down first. */
	#start(gesture: Gesture, event: PointerEvent) {
		const dx = event.clientX - gesture.x;
		const dy = event.clientY - gesture.y;
		if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return null;
		if (Math.abs(dx) <= Math.abs(dy) || !this.#options.swipeable(gesture.id)) {
			this.#gesture = null;
			return null;
		}
		const { node } = gesture;
		try {
			node.setPointerCapture(event.pointerId);
		} catch {
			// Only an active pointer can be captured, which the one of a dispatched event may not be.
		}
		gesture.drag = {
			sign: node.matches(':dir(rtl)') ? -1 : 1,
			width: node.offsetWidth,
			origin: event.clientX,
			at: event.clientX,
			time: event.timeStamp,
			speed: 0,
			offset: 0
		};
		this.dragging = gesture.id;
		return gesture.drag;
	}

	#move = (event: PointerEvent) => {
		const gesture = this.#gesture;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		const drag = gesture.drag ?? this.#start(gesture, event);
		if (!drag) return;
		const elapsed = event.timeStamp - drag.time;
		if (elapsed > 0) {
			const speed = ((event.clientX - drag.at) * drag.sign) / elapsed;
			drag.speed = clamp((drag.speed + speed) / 2, -fastest, fastest);
		}
		drag.at = event.clientX;
		drag.time = event.timeStamp;
		drag.offset = (event.clientX - drag.origin) * drag.sign;
		this.#show(gesture.node, drag);
	};

	#up = (event: PointerEvent) => {
		const gesture = this.#gesture;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		const drag = gesture.drag;
		if (!drag) {
			this.#gesture = null;
			return;
		}
		const speed = event.timeStamp - drag.time > rest ? 0 : drag.speed;
		if (drag.offset <= drag.width * share && speed <= flick) {
			this.#settle(gesture);
			return;
		}
		this.#release(gesture);
		// The slide's spring starts at the finger's speed, which needs the exit's time and distance.
		const style = getComputedStyle(gesture.node);
		const time = milliseconds(style.getPropertyValue('--palta-toast-exit-time'));
		if (time > 0) {
			const distance = drag.width + (parseFloat(style.getPropertyValue('--palta-space-4')) || 0);
			const velocity = seedVelocity(Math.max(speed, 0), time, distance);
			this.out.set(gesture.id, {
				to: drag.sign,
				easing: springEasing(swipeSpring, velocity)
			});
		}
		this.#options.close(gesture.id);
	};

	#cancel = (event: PointerEvent) => {
		const gesture = this.#gesture;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		if (gesture.drag) this.#settle(gesture);
		else this.#gesture = null;
	};

	/** The attachment for a toast's content. */
	attach = (id: number) => (node: HTMLElement) => {
		const off = [
			on(node, 'pointerdown', (event) => this.#down(id, event)),
			on(node, 'pointermove', this.#move),
			on(node, 'pointerup', this.#up),
			on(node, 'pointercancel', this.#cancel),
			// The capture of the swipe itself; a touch's implicit capture on the text it pressed goes
			// when the swipe captures the pointer.
			on(node, 'lostpointercapture', (event) => {
				if (event.target === node) this.#cancel(event);
			})
		];
		return () => {
			for (const stop of off) stop();
		};
	};
}
