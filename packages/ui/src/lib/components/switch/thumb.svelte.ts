import { untrack } from 'svelte';
import { on } from 'svelte/events';
import {
	runningRate,
	seedVelocity,
	springEasing,
	type SpringMotion,
	type SpringShape
} from '../../motion/spring.js';
import { milliseconds } from '../../motion/time.js';

const edges = ['start', 'end'] as const;
type Edge = (typeof edges)[number];

// The edge on the side the thumb moves to leads on a spring that settles a hair past its goal;
// the other follows on a steadier, slower one, so the thumb stretches a little on the way. A press
// moves one edge, on the lead spring.
const leadSpring: SpringShape = { damping: 0.78, frequency: 10.5 };
const trailSpring: SpringShape = { damping: 1, frequency: 9.5 };
// Durations as shares of the transition duration the stylesheet sets.
const leadShare = 1.25;
const trailShare = 1.4;
const pressShare = 0.75;
/** The fastest pointer, in pixels per millisecond, that seeds a spring. */
const fastest = 4;
/** Pixels the pointer moves before a press counts as a drag rather than a click. */
const slop = 3;
/** Milliseconds the pointer rests before a release for the thumb to leave it at no speed. */
const rest = 80;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** One edge's transition and the spring it follows. */
interface Motion extends SpringMotion {
	animation: Animation;
}

/** One pointer press, from the press to the release. */
interface Gesture {
	pointerId: number;
	/** The pointer's x at the press. */
	origin: number;
	/** Where the thumb was at the press, 0 off and 1 on. */
	from: number;
	/** 1, or -1 in right-to-left text, where on is to the left. */
	sign: number;
	/** The pixels the pressed thumb travels from off to on. */
	reach: number;
	/** The pointer's x when it last moved. */
	x: number;
	/** The time stamp of that move. */
	time: number;
	/** The pointer's speed in pixels per millisecond, averaged over its last moves. */
	speed: number;
}

/**
 * The thumb of a Switch. The stylesheet places its two edges from the state, the press, and the
 * drag, and transitions them; this aims each new transition with a spring that starts at the
 * edge's speed, so a change mid-travel or a release mid-drag carries on without a jolt. It also
 * runs the press and the drag.
 */
export class SwitchMotion {
	readonly #checked: () => boolean;
	/** Set while a pointer or Space holds the switch. */
	pressed = $state(false);
	/** Where a drag holds the thumb, from 0 off to 1 on, or null when there is no drag. */
	drag: number | null = $state(null);
	/** The state the thumb shows: during a drag, the side of the middle it is on. */
	readonly shown: boolean;
	readonly #dragging = $derived(this.drag !== null);
	#root: HTMLElement | null = null;
	#gesture: Gesture | null = null;
	#motion: Record<Edge, Motion | null> = { start: null, end: null };
	/** Each edge's place, sampled before a change renders. */
	#from: Record<Edge, number> = { start: 0, end: 0 };
	/** Each edge's speed in pixels per millisecond, sampled with its place. */
	#speed: Record<Edge, number> = { start: 0, end: 0 };
	/** The pointer's speed at the release of a drag, which both edges start at. */
	#thrown: number | null = null;
	/** The release that ended a drag, until the next click. */
	#release: PointerEvent | null = null;
	/** Set from the start of a touch drag until its touch ends or the next press. */
	#touchDrag = false;

	constructor(checked: () => boolean) {
		this.#checked = checked;
		this.shown = $derived(this.drag === null ? this.#checked() : this.drag >= 0.5);
		// Before the change renders, the running transitions still lead to the old goals.
		$effect.pre(() => {
			void [this.shown, this.pressed, this.#dragging];
			untrack(() => this.#sample());
		});
		$effect(() => {
			void [this.shown, this.pressed, this.#dragging];
			untrack(() => this.#shape());
		});
	}

	#transition(edge: Edge) {
		return this.#root
			?.getAnimations()
			.find(
				(animation): animation is CSSTransition =>
					animation instanceof CSSTransition &&
					animation.transitionProperty === `--palta-switch-${edge}` &&
					animation.playState !== 'finished'
			);
	}

	/** Pixels per millisecond the edge moves at now, from its running transition. */
	#velocity(edge: Edge) {
		const motion = this.#motion[edge];
		if (!motion || motion.animation.playState !== 'running') return 0;
		return runningRate(motion, Number(motion.animation.currentTime ?? 0));
	}

	#sample() {
		const root = this.#root;
		if (!root) return;
		const style = getComputedStyle(root);
		for (const edge of edges) {
			this.#from[edge] = parseFloat(style.getPropertyValue(`--palta-switch-${edge}`));
			this.#speed[edge] = this.#thrown ?? this.#velocity(edge);
		}
		this.#thrown = null;
	}

	/** Gives each transition that the change started its spring, duration, and start speed. */
	#shape() {
		const root = this.#root;
		if (!root) return;
		const style = getComputedStyle(root);
		const lead: Edge = this.shown ? 'end' : 'start';
		// A transition that turns back is shortened by the browser, so the base comes from the style.
		const base = milliseconds(style.transitionDuration.split(',')[0]);
		for (const edge of edges) {
			const animation = this.#transition(edge);
			if (!animation || animation === this.#motion[edge]?.animation) continue;
			const leads = this.pressed || edge === lead;
			const share = this.pressed ? pressShare : leads ? leadShare : trailShare;
			const duration = base * share;
			const shape = leads ? leadSpring : trailSpring;
			const from = this.#from[edge];
			const to = parseFloat(style.getPropertyValue(`--palta-switch-${edge}-goal`));
			const velocity = seedVelocity(this.#speed[edge], duration, to - from);
			animation.effect?.updateTiming({ duration, easing: springEasing(shape, velocity) });
			this.#motion[edge] = { animation, from, to, duration, shape, velocity };
		}
	}

	#down = (event: PointerEvent) => {
		const node = event.currentTarget as HTMLInputElement;
		const root = this.#root;
		// A touch the system cancels gets no touchend, which would leave the flag for the next tap.
		this.#touchDrag = false;
		if (event.button !== 0 || node.disabled || !root) return;
		const style = getComputedStyle(root);
		const track = getComputedStyle(node);
		// The thumb travels the track's width less its height, as the stylesheet sets it.
		const travel = parseFloat(track.width) - parseFloat(track.height);
		// A plain length in the stylesheet, so it reads in pixels.
		const stretch = parseFloat(style.getPropertyValue('--palta-switch-stretch'));
		this.#gesture = {
			pointerId: event.pointerId,
			origin: event.clientX,
			from: node.checked ? 1 : 0,
			// The thumb is drawn by the direction the switch inherits, so the drag follows it too.
			sign: style.direction === 'rtl' ? -1 : 1,
			reach: travel - stretch,
			x: event.clientX,
			time: event.timeStamp,
			speed: 0
		};
		this.pressed = true;
	};

	/**
	 * Once the pointer moves past the slop, the thumb follows it, and the switch captures the pointer
	 * so the drag goes on outside it. Until then a press that leaves the switch ends there, and its
	 * release elsewhere does not click it.
	 */
	#move = (event: PointerEvent) => {
		const gesture = this.#gesture;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		const offset = (event.clientX - gesture.origin) * gesture.sign;
		if (this.drag === null) {
			if (Math.abs(offset) < slop) return;
			if (event.pointerType === 'touch') this.#touchDrag = true;
			try {
				(event.currentTarget as HTMLInputElement).setPointerCapture(event.pointerId);
			} catch {
				// Only an active pointer can be captured, which the one of a dispatched event may not be.
			}
		}
		const elapsed = event.timeStamp - gesture.time;
		if (elapsed > 0) {
			const speed = ((event.clientX - gesture.x) * gesture.sign) / elapsed;
			gesture.speed = clamp((gesture.speed + speed) / 2, -fastest, fastest);
		}
		gesture.x = event.clientX;
		gesture.time = event.timeStamp;
		this.drag =
			gesture.reach > 0 ? clamp(gesture.from + offset / gesture.reach, 0, 1) : gesture.from;
	};

	/**
	 * A release after a drag leaves the switch on the side of the middle the thumb is on, and
	 * cancels the click that follows, if one does; a release without one lets the click toggle it.
	 */
	#up = (event: PointerEvent) => {
		const gesture = this.#gesture;
		const node = event.currentTarget as HTMLInputElement;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		this.#gesture = null;
		const drag = this.drag;
		if (drag !== null) {
			this.#thrown = event.timeStamp - gesture.time > rest ? 0 : gesture.speed;
			this.drag = null;
			this.#release = event;
			const checked = drag >= 0.5;
			if (checked !== node.checked) {
				node.checked = checked;
				node.dispatchEvent(new Event('input', { bubbles: true }));
				node.dispatchEvent(new Event('change', { bubbles: true }));
			}
		}
		this.pressed = false;
	};

	#cancel = () => {
		this.#gesture = null;
		this.drag = null;
		this.pressed = false;
	};

	attachRoot = (node: HTMLElement) => {
		this.#root = node;
		return () => {
			if (this.#root === node) this.#root = null;
		};
	};

	attachInput = (node: HTMLInputElement) => {
		const off = [
			on(node, 'pointerdown', this.#down),
			on(node, 'pointermove', this.#move),
			on(node, 'pointerup', this.#up),
			on(node, 'pointercancel', this.#cancel),
			on(node, 'pointerleave', () => {
				if (this.drag === null) this.#cancel();
			}),
			on(node, 'blur', this.#cancel),
			// A short touch drag can end with a click, which a cancelled touchend stops.
			on(node, 'touchend', (event) => {
				if (!this.#touchDrag) return;
				this.#touchDrag = false;
				event.preventDefault();
			}),
			// The first click after a drag ends it only if it comes from the same pointer, so a tap on
			// the label after a touch drag still toggles it. Where a click is not a PointerEvent, a
			// mouse or pen drag is the one that ends with a click.
			on(node, 'click', (event) => {
				const release = this.#release;
				this.#release = null;
				if (!release) return;
				const ends =
					event instanceof PointerEvent
						? event.pointerId === release.pointerId
						: release.pointerType !== 'touch';
				if (ends) event.preventDefault();
			}),
			// Space toggles on its release, so its press stretches the thumb as a pointer's does.
			on(node, 'keydown', (event) => {
				if (event.key === ' ' && !event.repeat && !this.#gesture) this.pressed = true;
			}),
			on(node, 'keyup', (event) => {
				if (event.key === ' ' && !this.#gesture) this.pressed = false;
			})
		];
		return () => {
			for (const stop of off) stop();
		};
	};
}
