import { on } from 'svelte/events';
import { runningRate, seedVelocity, springEasing, type SpringMotion } from '../../motion/spring.js';
import { milliseconds } from '../../motion/time.js';
import type { TabsState } from './tabs.svelte.js';

/** The layout box of a trigger in its list. Layout leaves transforms out. */
export interface Box {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Reads the box of a trigger from layout. */
export function boxOf(node: HTMLElement): Box {
	return {
		x: node.offsetLeft,
		y: node.offsetTop,
		width: node.offsetWidth,
		height: node.offsetHeight
	};
}

/** Where a box starts and how long it is on the axis the list runs along. */
function span(box: Box, vertical: boolean) {
	return vertical ? { at: box.y, size: box.height } : { at: box.x, size: box.width };
}

const edges = ['start', 'end'] as const;
type Edge = (typeof edges)[number];

/** Radians per duration of each edge's spring. The trailing edge's is lower, so it lags. */
const leadFrequency = 11;
const trailFrequency = 9.5;
/** Pixels the leading edge may pass its target, and the trailing edge a little less. */
const leadOvershoot = 4;
const trailOvershoot = 1.5;
/** The row glides with no overshoot while the pill springs, and keeps the leading edge in view. */
const rowEasing = 'cubic-bezier(0.3, 0.5, 0.2, 1)';
/** Share of the distance to a pressed tab that the pill reaches toward it, up to `pressReach`. */
const pressShare = 0.05;
const pressReach = 6;

/**
 * The indicator's lead and trail durations in milliseconds, 0 under reduced motion. Null where the
 * browser does not register the properties: they stay unresolved there, the pill's edges cannot
 * transition either, and the glide moves at once.
 */
function durations(style: CSSStyleDeclaration) {
	const lead = milliseconds(style.getPropertyValue('--palta-tabs-lead'));
	const trail = milliseconds(style.getPropertyValue('--palta-tabs-trail'));
	return lead >= 0 && trail >= 0 ? { lead, trail } : null;
}

/**
 * The damping ratio at which a move of `distance` pixels passes its target by about `overshoot`
 * pixels, so a long jump overshoots no more than a short one. Never below `floor`.
 */
function dampingFor(distance: number, overshoot: number, floor: number) {
	const share = Math.log(Math.min(overshoot / Math.max(distance, 1), 0.5));
	return Math.min(Math.max(-share / Math.sqrt(Math.PI ** 2 + share ** 2), floor), 0.95);
}

/**
 * The pill and the row of a glide list. The pill's two edges are registered properties with a
 * transition each: the edge on the side the pill moves to leads on a lively spring, and the other
 * follows on a slower, steadier one, so the pill stretches across the gap, then squashes a little
 * as the leading edge lands. Each new aim starts the springs at the edges' current velocity, so a
 * change mid-slide carries on without a jolt. A press on another tab reaches the pill toward it.
 */
export class Glide {
	readonly #root: TabsState;
	/** The edges the pill moves to, in pixels from the start of the list. */
	pill: { start: number; end: number } | null = $state(null);
	/**
	 * The way the pill moves along the list, toward its end or back toward its start, which decides
	 * the edge that leads. Edges are physical: in right-to-left text the next tab is `back`.
	 */
	moving: 'back' | 'forward' = $state('forward');
	easing: Record<Edge, string | undefined> = $state({ start: undefined, end: undefined });
	#indicator: HTMLElement | null = null;
	#box: Box | null = null;
	/** How far the pill reaches toward a pressed tab at each edge. */
	#press: Record<Edge, number> | null = null;
	#release: (() => void) | null = null;
	#motion: Record<Edge, SpringMotion | null> = { start: null, end: null };
	#row: Animation | null = null;

	constructor(root: TabsState) {
		this.#root = root;
	}

	get #vertical() {
		return this.#root.orientation === 'vertical';
	}

	/** Aims the pill at the box, reaching toward a pressed tab. Without `slide` it jumps there. */
	aim(box: Box | null, slide: boolean) {
		this.#box = box;
		const press = this.#press ?? { start: 0, end: 0 };
		const { at, size } = box ? span(box, this.#vertical) : { at: 0, size: 0 };
		const target = box && { start: at - press.start, end: at + size + press.end };
		const indicator = this.#indicator;
		const from = this.pill;
		const style = slide && indicator ? getComputedStyle(indicator) : null;
		const times = style && durations(style);
		if (!target || !from || !style || !times) {
			this.pill = target;
			this.#motion = { start: null, end: null };
			return;
		}
		const { lead, trail } = times;
		const now = {
			start: parseFloat(style.getPropertyValue('--palta-tabs-pill-start')),
			end: parseFloat(style.getPropertyValue('--palta-tabs-pill-end'))
		};
		const offset = (target.start + target.end - now.start - now.end) / 2;
		if (Math.abs(offset) > 0.5) this.moving = offset > 0 ? 'forward' : 'back';
		const easing = { ...this.easing };
		for (const edge of edges) {
			// An edge whose target holds keeps its running transition and its easing.
			if (target[edge] === from[edge]) continue;
			const leads = (edge === 'end') === (this.moving === 'forward');
			const duration = leads ? lead : trail;
			const distance = target[edge] - now[edge];
			const velocity = seedVelocity(this.#velocity(edge), duration, distance);
			const shape = leads
				? { damping: dampingFor(Math.abs(distance), leadOvershoot, 0.62), frequency: leadFrequency }
				: {
						damping: dampingFor(Math.abs(distance), trailOvershoot, 0.8),
						frequency: trailFrequency
					};
			easing[edge] = springEasing(shape, velocity);
			this.#motion[edge] = { from: now[edge], to: target[edge], duration, shape, velocity };
		}
		this.easing = easing;
		this.pill = target;
	}

	/** Pixels per millisecond the edge moves at now, from its running transition. */
	#velocity(edge: Edge) {
		const motion = this.#motion[edge];
		const running = this.#indicator
			?.getAnimations()
			.find(
				(animation) =>
					animation instanceof CSSTransition &&
					animation.transitionProperty === `--palta-tabs-pill-${edge}`
			);
		if (!motion || !running) return 0;
		return runningRate(motion, Number(running.currentTime));
	}

	/** Whether the row or column is sliding to a tab. */
	get sliding() {
		return this.#row !== null;
	}

	#stopRow = () => {
		this.#row?.cancel();
		this.#row = null;
	};

	/**
	 * Scrolls the row, or the column of a vertical list, so the tab sits in the middle of the
	 * track, or as near as the ends allow. The scroll position stays the only offset of the row,
	 * so touch, a trackpad, and the wheel keep working; a press, a touch, or the wheel stops the
	 * slide where it is. The slide's timing is an animation on the indicator with no keyframes,
	 * which starts with the pill's transitions and lasts as long as the leading edge; each frame
	 * writes its eased progress into the scroll position.
	 */
	center = (node: HTMLElement, slide: boolean) => {
		const viewport = this.#root.viewport;
		const indicator = this.#indicator;
		if (!viewport || !indicator) return;
		this.#stopRow();
		const vertical = this.#vertical;
		const track = viewport.getBoundingClientRect();
		const rect = node.getBoundingClientRect();
		const max = vertical
			? viewport.scrollHeight - viewport.clientHeight
			: viewport.scrollWidth - viewport.clientWidth;
		// A right-to-left row scrolls from 0 at its start to `-max`.
		const reversed = !vertical && viewport.matches(':dir(rtl)');
		const scroll = (position: number) => {
			if (vertical) viewport.scrollTop = position;
			else viewport.scrollLeft = position;
		};
		const from = vertical ? viewport.scrollTop : viewport.scrollLeft;
		const offset = vertical
			? rect.top + rect.height / 2 - (track.top + track.height / 2)
			: rect.left + rect.width / 2 - (track.left + track.width / 2);
		const to = Math.min(Math.max(from + offset, reversed ? -max : 0), reversed ? 0 : max);
		const duration = slide ? (durations(getComputedStyle(indicator))?.lead ?? 0) : 0;
		if (duration === 0 || Math.abs(to - from) < 0.5) {
			scroll(to);
			return;
		}
		const animation = indicator.animate(null, { duration, easing: rowEasing, fill: 'both' });
		this.#row = animation;
		const follow = () => {
			if (this.#row !== animation) return;
			scroll(from + (to - from) * (animation.effect?.getComputedTiming().progress ?? 0));
			if (animation.playState === 'finished') this.#stopRow();
			else requestAnimationFrame(follow);
		};
		requestAnimationFrame(follow);
	};

	/**
	 * Reaches the pill toward another tab while the pointer presses it, except on its close mark.
	 * Release ends the reach, and on the tab its click selects it. Escape, or a release
	 * elsewhere, takes the pill back.
	 */
	#pointerdown = (event: PointerEvent) => {
		const box = this.#box;
		const indicator = this.#indicator;
		const target = event.target instanceof Element ? event.target : null;
		const tab = target?.closest('[role="tab"]');
		if (event.button !== 0 || !box || !indicator || !(tab instanceof HTMLElement)) return;
		if (target?.closest('[data-slot="tabs-close"]')) return;
		if (tab.getAttribute('aria-selected') === 'true' || tab.matches(':disabled')) return;
		// Under reduced motion, or where the glide moves at once, the pill does not reach.
		if (!durations(getComputedStyle(indicator))?.lead) return;
		const pressed = span(boxOf(tab), this.#vertical);
		const current = span(box, this.#vertical);
		const distance = pressed.at + pressed.size / 2 - (current.at + current.size / 2);
		const reach = Math.min(Math.abs(distance) * pressShare, pressReach);
		this.#release?.();
		this.#press = distance > 0 ? { start: 0, end: reach } : { start: reach, end: 0 };
		this.aim(box, true);
		const release = () => {
			for (const stop of off) stop();
			this.#release = null;
			this.#press = null;
			this.aim(this.#box, true);
		};
		const off = [
			on(window, 'pointerup', release),
			on(window, 'pointercancel', release),
			on(window, 'keydown', (event) => {
				if (event.key === 'Escape') release();
			})
		];
		this.#release = release;
	};

	attachIndicator = (node: HTMLElement) => {
		this.#indicator = node;
		return () => {
			this.#stopRow();
			if (this.#indicator === node) this.#indicator = null;
		};
	};

	/** The listeners of the list and of the scroll area around it. */
	attachList = (list: HTMLElement) => {
		const area = list.closest('[data-slot="scroll-area"]') ?? list;
		const off = [
			on(list, 'pointerdown', this.#pointerdown),
			on(area, 'pointerdown', this.#stopRow),
			on(area, 'touchstart', this.#stopRow, { passive: true }),
			on(area, 'wheel', this.#stopRow, { passive: true })
		];
		this.#root.center = this.center;
		return () => {
			for (const stop of off) stop();
			this.#release?.();
			this.#stopRow();
			if (this.#root.center === this.center) this.#root.center = null;
		};
	};
}
