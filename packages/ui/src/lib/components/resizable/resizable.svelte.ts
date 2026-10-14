import { createContext, untrack } from 'svelte';
import { on } from 'svelte/events';
import { springEasing, springOffset, type SpringShape } from '../../motion/spring.js';
import { milliseconds } from '../../motion/time.js';
import type { ResizableDirection, ResizableState, ResizableUnit } from './types.js';

/** How far each arrow key moves a handle, in the unit of the panel it resizes. */
const steps: Record<ResizableUnit, number> = { px: 16, '%': 2 };

/** Collapsing settles without overshoot; expanding passes its size by well under 1%. */
const collapseSpring: SpringShape = { damping: 1, frequency: 8.5 };
const expandSpring: SpringShape = { damping: 0.9, frequency: 9 };
const collapseEasing = springEasing(collapseSpring, 0);
const expandEasing = springEasing(expandSpring, 0);
/** The empty animations that time a collapse or an expand, one for each value of `data-moving`. */
const markers = ['palta-resizable-motion-a', 'palta-resizable-motion-b'];
/**
 * A collapse takes this share of the panel duration, which an expand takes in full. Opened by a
 * drag, the panel catches up with the pointer in the second share.
 */
const collapseShare = 180 / 220;
const catchUpShare = 120 / 220;
/**
 * The least milliseconds a spring takes per pixel it travels, so a long travel slows down rather
 * than moving the edge more than about 40px in a frame.
 */
const pace = 1.6;
/** Past a limit the edge moves this share of the pointer's travel, up to `stretch` pixels. */
const resistance = 0.3;
const stretch = 12;
/**
 * Shares of the way from the collapsed size to the minimum: a drag below the first collapses a
 * collapsible panel, and once collapsed only a drag above the second expands it again, so a
 * pointer that wavers at either point does not flip it back and forth.
 */
const collapseAt = 0.5;
const expandAt = 0.75;
/** The opacity the content fades to while a drag pulls the panel toward collapsing. */
const preview = 0.6;
/** The share of a drag's collapse, at its end, over which the line at the outer edge fades out. */
const fadeShare = 0.3;
/**
 * The delay and length of the fades over the end of a collapse, of the line at the outer edge and
 * of the pill, as shares of the panel duration. The handle sets them as custom properties.
 */
export const collapseFade = {
	delay: collapseShare * (1 - fadeShare),
	length: collapseShare * fadeShare
};
/** The fastest pointer, in pixels per millisecond, that seeds a spring. */
const fastest = 4;
/** Pixels the pointer moves before a press counts as a drag rather than a click. */
const slop = 3;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** The length of an element along the direction of its group, in pixels. */
function length(node: Element, vertical: boolean) {
	const box = node.getBoundingClientRect();
	return vertical ? box.height : box.width;
}

/** The panel duration in milliseconds at `node`, which reduced motion makes 0. */
function panelTime(node: Element) {
	const time = milliseconds(getComputedStyle(node).getPropertyValue('--palta-resizable-time'));
	return time > 0 ? time : 0;
}

/**
 * A layer over the viewport for the length of a drag. It takes the pointer from the page under it,
 * frames included, so the resize cursor shows everywhere and no text gets selected, and starting or
 * ending a drag restyles this one element. A modal dialog leaves the page around it inert, so in
 * one the layer goes in the dialog.
 */
function cover(node: HTMLElement, vertical: boolean) {
	const layer = node.ownerDocument.createElement('div');
	layer.className = 'palta-resizable-overlay';
	layer.dataset.slot = 'resizable-overlay';
	layer.dataset.direction = vertical ? 'vertical' : 'horizontal';
	(node.closest('dialog') ?? node.ownerDocument.body).append(layer);
	return layer;
}

export interface ResizableGroupOptions {
	readonly direction: ResizableDirection;
}

type Part = ResizablePanelState | ResizableHandleState;

/** A handle, the panel it resizes, and whether that panel comes before it. */
interface Link {
	handle: ResizableHandleState;
	panel: ResizablePanelState;
	before: boolean;
}

/** The panels and handles of one `Resizable.Group`, in the order they render. */
export class ResizableGroupState {
	readonly #options: ResizableGroupOptions;
	element: HTMLElement | null = null;
	/** Set while a pointer holds a handle of the group, which then ignores presses on the others. */
	held = false;
	/** The size of the group in pixels, once it renders. */
	width = $state(0);
	height = $state(0);
	#parts: Part[] = [];
	/** Counts changes to the parts and their order, so what depends on them is read again. */
	#version = $state(0);

	#panels = $derived.by(() => {
		void this.#version;
		return this.#parts.filter((part) => part instanceof ResizablePanelState);
	});

	/**
	 * A panel takes one handle. A handle resizes the panel before it when that panel has a size
	 * and no handle yet, and otherwise the panel after it when that one has a size.
	 */
	#links = $derived.by(() => {
		void this.#version;
		const parts = this.#parts;
		const links: Link[] = [];
		for (const [index, handle] of parts.entries()) {
			if (handle instanceof ResizablePanelState) continue;
			const previous = parts[index - 1];
			const next = parts[index + 1];
			const taken = links.some((link) => link.panel === previous);
			if (previous instanceof ResizablePanelState && previous.sized && !taken) {
				links.push({ handle, panel: previous, before: true });
			} else if (next instanceof ResizablePanelState && next.sized) {
				links.push({ handle, panel: next, before: false });
			}
		}
		return links;
	});

	constructor(options: ResizableGroupOptions) {
		this.#options = options;
	}

	get vertical() {
		return this.#options.direction === 'vertical';
	}

	/** Pixels along the direction of the group, or 0 before it renders. */
	get length() {
		return this.vertical ? this.height : this.width;
	}

	get panels(): readonly ResizablePanelState[] {
		return this.#panels;
	}

	/** Whether a drag shows its own pixels, so the panels that fill can give way past a limit. */
	get dragging() {
		return this.#panels.some((panel) => panel.override !== null);
	}

	link(handle: ResizableHandleState) {
		return this.#links.find((link) => link.handle === handle);
	}

	/** Whether the panel comes before the handle that resizes it. */
	before(panel: ResizablePanelState) {
		return this.#links.find((link) => link.panel === panel)?.before ?? false;
	}

	/** Adds a panel or a handle, last until it renders. Returns the function that removes it. */
	add(part: Part) {
		this.#parts.push(part);
		this.#version++;
		return () => {
			const index = this.#parts.indexOf(part);
			if (index === -1) return;
			this.#parts.splice(index, 1);
			this.#version++;
		};
	}

	/**
	 * Puts the parts that have an element in the order of their elements in the page, and leaves
	 * the others where they are. Called when a part renders, so one rendered later between others
	 * takes its place among them.
	 */
	order() {
		const placed = this.#parts.filter((part) => part.element !== null);
		const sorted = placed.toSorted((a, b) =>
			a.element && b.element && precedes(a.element, b.element) ? -1 : 1
		);
		if (sorted.every((part, index) => part === placed[index])) return;
		let next = 0;
		this.#parts = this.#parts.map((part) => (part.element === null ? part : sorted[next++]));
		untrack(() => this.#version++);
	}
}

function precedes(a: Node, b: Node) {
	return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/** A panel's size, in its unit, and whether it is collapsed. */
export interface PanelSnapshot {
	size: number;
	collapsed: boolean;
}

export interface ResizablePanelOptions {
	readonly id: string;
	readonly defaultSize: number | undefined;
	/** The bound size, before the minimum and maximum apply. */
	readonly size: number | undefined;
	readonly minSize: number;
	readonly maxSize: number | undefined;
	readonly unit: ResizableUnit;
	readonly collapsible: boolean;
	readonly collapsed: boolean;
	/** The `collapsedSize` prop. */
	readonly collapsedSize: number;
	readonly sheet: boolean;
	/** The `duration` prop, in milliseconds. */
	readonly duration: number | undefined;
	/** The `easing` prop, which replaces the springs of collapsing and expanding. */
	readonly easing: string | undefined;
	/** Writes the bindable props. */
	set(next: PanelSnapshot): void;
	/** Calls the change callbacks of the values that differ from `previous`. */
	notify(previous: PanelSnapshot): void;
	/** Writes the `state` prop and calls `onStateChange`. */
	setState(state: ResizableState): void;
}

export class ResizablePanelState {
	readonly #group: ResizableGroupState;
	readonly #options: ResizablePanelOptions;
	element: HTMLElement | null = null;
	/** Set from a drag until its motion settles, so collapsing and expanding do not animate. */
	dragging = false;
	/** Pixels the panel shows while a drag moves it, before the drag commits a size. */
	override: number | null = $state(null);
	/** Whether a drag shows the panel collapsed, before it commits. */
	dragCollapsed: boolean | null = $state(null);
	/** The content's opacity while a drag pulls the panel toward collapsing. */
	opacity: number | null = $state(null);
	/** Pixels the content keeps along the group while a drag moves the panel. */
	frozen: number | null = $state(null);
	/**
	 * Set while the size moves to collapse or expand, from any cause but a drag, until it ends. Each
	 * move switches it between `a` and `b`, which restarts the empty animation that times the move.
	 */
	moving: 'a' | 'b' | null = $state(null);
	#marker: 'a' | 'b' = 'b';
	/** Pixels the motion covers at most, and the lowest and highest it may have reached. */
	#travel = $state(0);
	#reach = { low: 0, high: 0 };
	/**
	 * The size and collapsed state `update` last saw, or that the panel last came to rest at or
	 * started to move to, so a drag's own commit does not count as a change.
	 */
	#was: PanelSnapshot;
	#state: ResizableState = $state('expanded');

	constructor(group: ResizableGroupState, options: ResizablePanelOptions) {
		this.#group = group;
		this.#options = options;
		this.#was = this.snapshot();
		this.#state = this.collapsed ? 'collapsed' : 'expanded';
	}

	/** What the panel is doing: at rest, animating, or following a drag. */
	get state() {
		return this.#state;
	}

	/** Moves the panel to `next` and reports it, when it differs. */
	enter(next: ResizableState) {
		if (next === this.#state) return;
		this.#state = next;
		this.#options.setState(next);
	}

	/** Puts the panel at rest, collapsed or expanded. */
	rest() {
		this.#was = this.snapshot();
		this.enter(this.collapsed ? 'collapsed' : 'expanded');
	}

	get id() {
		return this.#options.id;
	}

	/** Whether the panel comes before the handle that resizes it. */
	get beforeHandle() {
		return this.#group.before(this);
	}

	/** Whether the panel keeps a size of its own, rather than filling the space left. */
	get sized() {
		return this.#options.defaultSize !== undefined;
	}

	get defaultSize() {
		return this.#options.defaultSize;
	}

	get unit() {
		return this.#options.unit;
	}

	get minSize() {
		return this.#options.minSize;
	}

	get maxSize() {
		return this.#options.maxSize ?? (this.unit === '%' ? 100 : Infinity);
	}

	get collapsible() {
		return this.#options.collapsible;
	}

	get collapsed() {
		return this.#options.collapsible && this.#options.collapsed;
	}

	/** The size while collapsed, in its unit. One that is not below the minimum gives 0. */
	get collapsedSize() {
		const size = this.#options.collapsedSize;
		return size > 0 && size < this.minSize ? size : 0;
	}

	/** Collapsed as shown: during a drag, before it commits, as the drag shows it. */
	get shownCollapsed() {
		return this.dragCollapsed ?? this.collapsed;
	}

	get sheet() {
		return this.#options.sheet;
	}

	get duration() {
		return this.#options.duration;
	}

	/**
	 * Whether the handle lies along the outer edge of the group when the panel is collapsed. A panel
	 * that collapses to a strip keeps the handle at the strip's inner edge.
	 */
	get outer() {
		if (this.collapsedSize > 0) return false;
		const panels = this.#group.panels;
		return this.beforeHandle ? panels[0] === this : panels.at(-1) === this;
	}

	/** The size in its unit, within the minimum and maximum. It holds while collapsed. */
	get size() {
		const size = this.#options.size ?? this.#options.defaultSize ?? 0;
		return clamp(size, this.minSize, Math.max(this.minSize, this.maxSize));
	}

	snapshot(): PanelSnapshot {
		return { size: this.size, collapsed: this.collapsed };
	}

	/** Pixels of `value`, in this panel's unit, in a group `total` pixels long. */
	px(value: number, total: number) {
		return this.unit === '%' ? (value * total) / 100 : value;
	}

	/** `px` pixels in this panel's unit: whole pixels, or percent to two decimals. */
	fromPx(px: number, total: number) {
		return this.unit === '%' ? Math.round((px / total) * 10000) / 100 : Math.round(px);
	}

	/**
	 * Changes the size or the collapsed state, and calls the change callbacks of what changed.
	 * Returns what it wrote, which a callback may have changed since.
	 */
	change(next: Partial<PanelSnapshot>): PanelSnapshot {
		const previous = this.snapshot();
		const written = { ...previous, ...next };
		this.#options.set(written);
		this.#options.notify(previous);
		return written;
	}

	/** Pixels of the open size, or null for a size in percent before the group renders. */
	get open() {
		const total = this.#group.length;
		return this.unit === '%' && total === 0 ? null : this.px(this.size, total);
	}

	/** Pixels while collapsed. */
	get shut() {
		return this.px(this.collapsedSize, this.#group.length);
	}

	/**
	 * The CSS that moves the size while it collapses or expands, as custom properties: the easing,
	 * the share of the panel duration it takes, and the least time for its travel at the pace.
	 */
	get motion() {
		if (this.moving === null) return null;
		const collapsing = this.collapsed;
		return {
			easing: this.#options.easing ?? (collapsing ? collapseEasing : expandEasing),
			share: collapsing ? collapseShare : 1,
			pace: `${pace * this.#travel}ms`
		};
	}

	/**
	 * Follows a change of `size` or `collapsed`. Collapsing and expanding move the size, from any
	 * cause but a drag, and a new size while it moves turns the motion toward it. Any other change
	 * leaves the panel at rest.
	 */
	update(now: PanelSnapshot) {
		const was = this.#was;
		this.#was = now;
		if (this.dragging) return;
		if (now.collapsed !== was.collapsed || (now.size !== was.size && this.moving !== null)) {
			this.move(was.collapsed ? this.shut : this.px(was.size, this.#group.length));
		} else if (this.moving === null) this.rest();
	}

	/**
	 * Moves the size from `from` pixels, or from where a motion under way has it, to the size the
	 * panel has now: without overshoot to collapse, and with a trace of it to expand. The panel's
	 * box changes size, so the panels beside it take or give the space on every frame, while its
	 * content keeps the open size and moves with the edge at the handle, clipped by the panel, so it
	 * does not wrap again on every frame.
	 */
	move(from: number) {
		if (!this.element) {
			this.halt();
			this.rest();
			return;
		}
		const to = this.collapsed ? this.shut : (this.open ?? 0);
		// A motion under way is somewhere between the ends of the motions before it.
		const reach = this.moving === null ? { low: from, high: from } : this.#reach;
		this.#reach = { low: Math.min(reach.low, to), high: Math.max(reach.high, to) };
		this.#travel = Math.max(to - this.#reach.low, this.#reach.high - to);
		this.#marker = this.#marker === 'a' ? 'b' : 'a';
		this.moving = this.#marker;
		this.#was = this.snapshot();
	}

	/** Stops the size motion where it is. Says whether one was running. */
	halt() {
		if (this.moving === null) return false;
		this.moving = null;
		return true;
	}

	/** Ends the motion and puts the panel at rest. */
	#end() {
		if (this.halt()) this.rest();
	}

	/**
	 * Listens for the end of the size motion. The motion ends with the panel's own `flex-basis`
	 * transition, which a reversal shortens. Where none runs, at 0 ms, with no length to cover, or
	 * cancelled with none in its place, the empty animation as long as the motion ends it.
	 */
	attach = (node: HTMLElement) => {
		this.element = node;
		this.#group.order();
		const basis = (event: TransitionEvent) =>
			event.target === node && event.propertyName === 'flex-basis';
		const off = [
			on(node, 'transitionrun', (event) => {
				if (basis(event) && this.moving !== null) {
					this.enter(this.collapsed ? 'collapsing' : 'expanding');
				}
			}),
			on(node, 'transitionend', (event) => {
				if (basis(event)) this.#end();
			}),
			on(node, 'animationend', (event) => {
				if (event.target === node && markers.includes(event.animationName)) {
					this.#end();
				}
			})
		];
		return () => {
			for (const remove of off) remove();
			if (this.element !== node) return;
			this.element = null;
			// A panel that leaves the group, as it does for a sheet, ends its motion at rest.
			this.#end();
		};
	};
}

/**
 * A spring that carries the shown pixels to the target, as their offset from it, so the edge
 * catches up with a target that moves with the pointer.
 */
interface Spring {
	shape: SpringShape;
	/** Milliseconds, and when it started. */
	duration: number;
	start: number;
	/** The offset in pixels at the start, and its speed then in pixels per millisecond. */
	from: number;
	velocity: number;
	/** The offset now, and its speed. */
	offset: number;
	rate: number;
}

/** One drag, from the press until its motion settles after the release. */
interface Gesture {
	node: HTMLElement;
	pointerId: number;
	/** The pointer's client coordinate along the group at the press. */
	origin: number;
	/** 1 when moving right, or down, grows the panel, and -1 when it shrinks it. */
	sign: number;
	/**
	 * Pixels along the group, the panel's pixels at the press, its limits, and its pixels while
	 * collapsed.
	 */
	total: number;
	from: number;
	min: number;
	max: number;
	shut: number;
	start: PanelSnapshot;
	/** The panel duration in milliseconds, or 0 under reduced motion. */
	time: number;
	/** The pixels the pointer asks for, when it last moved, and its speed in pixels per millisecond. */
	px: number;
	at: number;
	speed: number;
	collapsed: boolean;
	/** Set once the drag opens the collapsed panel, until the pointer passes the minimum. */
	opened: boolean;
	/** Set once the drag collapses the panel, until it opens it again. */
	closing: boolean;
	/** Set while the spring that opens the collapsed panel runs. */
	opening: boolean;
	/** Whether the pointer has moved far enough for the press to be a drag rather than a click. */
	moved: boolean;
	/** Whether the press stopped the panel's size animation, which a click picks up again. */
	interrupted: boolean;
	/** Removes the listener that ends the drag when the window loses focus. */
	off: () => void;
	/** The layer over the viewport, until the release. */
	overlay: HTMLElement;
	/** The pixels committed at the release, and the size and collapsed state it wrote. */
	committed: number | null;
	written: PanelSnapshot | null;
	/** The pixels shown. */
	shown: number;
	spring: Spring | null;
	frame: number;
}

/**
 * The length of the group, the panel's pixels, and the most pixels it can take: its own and what
 * the panels that fill have above their minimum, or the length of the group when none fills.
 */
interface Room {
	total: number;
	from: number;
	limit: number;
}

/** A handle, and the panel beside it that it resizes. */
export class ResizableHandleState {
	readonly #group: ResizableGroupState;
	element: HTMLElement | null = null;
	dragging = $state(false);
	/** Set by a press, and cleared by a key or blur, so a pressed handle shows no focus ring. */
	pressed = $state(false);
	/** How far a drag out of a collapsed panel has come toward opening it, from 0 to 1. */
	progress = $state(0);
	/** The opacity of the line while a drag collapses the panel at the outer edge of the group. */
	line: number | null = $state(null);
	#gesture: Gesture | null = null;

	constructor(group: ResizableGroupState) {
		this.#group = group;
	}

	/** The panel the handle resizes, if any. */
	get panel() {
		return this.#group.link(this)?.panel ?? null;
	}

	/** Whether the panel the handle resizes comes before it. */
	get before() {
		return this.#group.link(this)?.before ?? false;
	}

	#room(panel: ResizablePanelState): Room | null {
		const group = this.#group;
		const node = group.element;
		if (!node || !panel.element) return null;
		const vertical = group.vertical;
		const total = vertical ? node.clientHeight : node.clientWidth;
		const from = length(panel.element, vertical);
		let fills = false;
		let room = 0;
		for (const other of group.panels) {
			if (other.sized || !other.element) continue;
			fills = true;
			room += Math.max(length(other.element, vertical) - other.px(other.minSize, total), 0);
		}
		return { total, from, limit: fills ? from + room : total };
	}

	/** The panel's smallest and largest pixels, within the room the panels that fill leave. */
	#limits(panel: ResizablePanelState, room: Room) {
		const min = panel.px(panel.minSize, room.total);
		return { min, max: Math.max(min, Math.min(panel.px(panel.maxSize, room.total), room.limit)) };
	}

	/**
	 * 1 when moving the handle right, or down, grows the panel. In right-to-left text a horizontal
	 * group lays out from the right, so the panel before the handle is on its right.
	 */
	#sign() {
		const group = this.#group;
		const rtl =
			!group.vertical &&
			group.element !== null &&
			getComputedStyle(group.element).direction === 'rtl';
		return (this.before ? 1 : -1) * (rtl ? -1 : 1);
	}

	#coordinate(event: PointerEvent) {
		return this.#group.vertical ? event.clientY : event.clientX;
	}

	/**
	 * The pixels to show for the pointer. Within the limits that is the pointer. Below the minimum
	 * of a collapsible panel the edge resists, moving a share of the pointer's travel; past a limit
	 * of any other it stretches a little and stops. Collapsed, the panel peeks out of its collapsed
	 * size by the same share of the pointer's travel, so a drag out of it shows from the first pixel.
	 * Opened by the drag, it holds at the minimum until the pointer passes it. Under reduced motion
	 * the limits hold firm.
	 */
	#target(gesture: Gesture, panel: ResizablePanelState) {
		if (gesture.committed !== null) return gesture.committed;
		if (gesture.collapsed) {
			return gesture.shut + resistance * Math.max(gesture.px - gesture.shut, 0);
		}
		const { px, min, max } = gesture;
		const reduced = gesture.time === 0;
		if (px < min) {
			const pull = resistance * (min - px);
			if (reduced || gesture.opened) return min;
			return min - (panel.collapsible ? pull : Math.min(pull, stretch));
		}
		if (px > max) return reduced ? max : max + Math.min(resistance * (px - max), stretch);
		return px;
	}

	/** Whether the target moves with the pointer, as it does within the limits. */
	#follows(gesture: Gesture) {
		return (
			gesture.committed === null &&
			!gesture.collapsed &&
			gesture.px >= gesture.min &&
			gesture.px <= gesture.max
		);
	}

	/**
	 * Starts a spring from the shown pixels toward the target, with the edge moving at `velocity`
	 * pixels per millisecond. It takes `share` of the panel duration, or longer for a long travel.
	 */
	#spring(
		gesture: Gesture,
		panel: ResizablePanelState,
		shape: SpringShape,
		share: number,
		velocity: number
	) {
		if (gesture.time === 0) return;
		const offset = gesture.shown - this.#target(gesture, panel);
		const rate = velocity - (this.#follows(gesture) ? gesture.speed : 0);
		gesture.spring = {
			shape,
			duration: Math.max(gesture.time * share, pace * Math.abs(offset)),
			start: performance.now(),
			from: offset,
			velocity: rate,
			offset,
			rate
		};
		cancelAnimationFrame(gesture.frame);
		gesture.frame = requestAnimationFrame(this.#step);
	}

	/** Moves the running spring to the frame's time, and ends it once its duration is over. */
	#step = (now: number) => {
		const gesture = this.#gesture;
		const panel = this.panel;
		const spring = gesture?.spring;
		if (!gesture || !spring || !panel) return;
		const t = Math.max(now - spring.start, 0) / spring.duration;
		if (t >= 1) {
			gesture.spring = null;
			gesture.opening = false;
		} else {
			const { duration } = spring;
			const next = springOffset(spring.shape, spring.from, spring.velocity * duration, t);
			spring.offset = next.offset;
			spring.rate = next.rate / duration;
		}
		this.#paint(gesture, panel);
		if (gesture.spring) gesture.frame = requestAnimationFrame(this.#step);
		else this.#settle(gesture, panel);
	};

	/**
	 * The panel's state while a drag moves it: springing shut, springing open, peeking out of
	 * collapsed, or resizing. Null for a press that has not moved, and once released with no spring
	 * left, where `#settle` puts the panel at rest.
	 */
	#phase(gesture: Gesture): ResizableState | null {
		if (!gesture.moved) return null;
		if (gesture.spring) {
			return gesture.collapsed ? 'collapsing' : gesture.opening ? 'expanding' : 'resizing';
		}
		if (gesture.committed !== null) return null;
		return gesture.collapsed ? 'peeking' : 'resizing';
	}

	/**
	 * Shows the gesture on the panel: its pixels, its collapsed state, its state, the content's fade,
	 * and the line's.
	 */
	#paint(gesture: Gesture, panel: ResizablePanelState) {
		const phase = this.#phase(gesture);
		if (phase) panel.enter(phase);
		const spring = gesture.spring;
		gesture.shown = this.#target(gesture, panel) + (spring?.offset ?? 0);
		panel.override = gesture.shown;
		panel.dragCollapsed = gesture.collapsed;
		// Springing open, the content keeps at least the minimum and grows with the edge.
		if (gesture.opening) panel.frozen = Math.max(gesture.min, gesture.shown);
		else if (!gesture.collapsed && !gesture.spring) panel.frozen = null;
		// The content fades across the stretch the edge resists over, and stays faded below it.
		const travel = gesture.min - gesture.shut;
		const span = resistance * collapseAt * travel;
		const fade =
			panel.collapsible && span > 0
				? clamp((gesture.shown - (gesture.min - span)) / span, 0, 1)
				: 1;
		panel.opacity = fade < 1 ? preview + (1 - preview) * fade : null;
		const opening = resistance * expandAt * travel;
		this.progress =
			gesture.collapsed && opening > 0 ? clamp((gesture.shown - gesture.shut) / opening, 0, 1) : 0;
		// At the outer edge the line fades over the last of the collapse's travel, and stays hidden
		// while the drag holds the panel collapsed.
		this.line =
			gesture.closing && panel.outer && gesture.time > 0
				? spring && spring.from > 0
					? Math.min(clamp(spring.offset / (fadeShare * spring.from), 0, 1), this.line ?? 1)
					: 0
				: null;
		let way = 0;
		if (gesture.committed === null && !gesture.collapsed) {
			if (gesture.px >= gesture.max) way = -1;
			else if (gesture.px <= gesture.min && !panel.collapsible) way = 1;
		}
		// At a limit the overlay's cursor points the one way the handle can move, as a compass point.
		const physical = way * gesture.sign;
		const limit =
			physical === 0
				? undefined
				: this.#group.vertical
					? physical > 0
						? 's'
						: 'n'
					: physical > 0
						? 'e'
						: 'w';
		const { dataset } = gesture.overlay;
		if (limit === dataset.limit) return;
		if (limit) dataset.limit = limit;
		else delete dataset.limit;
	}

	#down = (event: PointerEvent) => {
		const panel = this.panel;
		const node = event.currentTarget;
		const group = this.#group;
		if (event.button !== 0 || group.held || !panel || !(node instanceof HTMLElement)) return;
		this.#stop();
		const room = this.#room(panel);
		if (!room) return;
		event.preventDefault();
		group.held = true;
		this.pressed = true;
		// Safari does not focus a pressed element, and the keys work from the handle afterwards.
		node.focus({ preventScroll: true, focusVisible: false });
		try {
			node.setPointerCapture(event.pointerId);
		} catch {
			// Only an active pointer can be captured, which the one of a dispatched event may not be.
		}
		const { min, max } = this.#limits(panel, room);
		const start = panel.snapshot();
		// A press during the size animation holds the edge where it is.
		const interrupted = panel.halt();
		if (interrupted) panel.override = room.from;
		const gesture: Gesture = {
			node,
			pointerId: event.pointerId,
			origin: this.#coordinate(event),
			sign: this.#sign(),
			total: room.total,
			from: room.from,
			min,
			max,
			shut: panel.px(panel.collapsedSize, room.total),
			start,
			time: panelTime(node),
			px: room.from,
			at: event.timeStamp,
			speed: 0,
			collapsed: start.collapsed,
			opened: false,
			closing: false,
			opening: false,
			moved: false,
			interrupted,
			off: () => {},
			overlay: cover(node, group.vertical),
			committed: null,
			written: null,
			shown: room.from,
			spring: null,
			frame: 0
		};
		// Switching to another window ends the drag where it is.
		gesture.off = on(window, 'blur', () => {
			if (gesture.committed === null) this.#release(gesture, panel, false);
		});
		this.#gesture = gesture;
		// A collapsed panel peeks out with its content at its minimum length, clipped by the panel.
		if (start.collapsed) panel.frozen = min;
		panel.dragging = true;
		this.dragging = true;
	};

	/**
	 * Follows the pointer. Below halfway from its collapsed size to its minimum a collapsible panel
	 * springs shut from where the edge is, at the pointer's speed, and keeps the size it had when the
	 * drag began. Once shut it opens again only above three quarters of that way, and springs out to
	 * its minimum or the pointer, whichever is larger, at the pointer's speed, catching up with it in
	 * a short spring.
	 */
	#move = (event: PointerEvent) => {
		const gesture = this.#gesture;
		const panel = this.panel;
		if (!gesture || !panel || gesture.committed !== null || event.pointerId !== gesture.pointerId) {
			return;
		}
		const px = gesture.from + (this.#coordinate(event) - gesture.origin) * gesture.sign;
		const elapsed = event.timeStamp - gesture.at;
		if (elapsed > 0) {
			const speed = (px - gesture.px) / elapsed;
			gesture.speed = clamp((gesture.speed + speed) / 2, -fastest, fastest);
		}
		gesture.px = px;
		gesture.at = event.timeStamp;
		if (Math.abs(px - gesture.from) >= slop) gesture.moved = true;
		if (px >= gesture.min) gesture.opened = false;
		if (panel.collapsible) {
			const { min, shut } = gesture;
			if (!gesture.collapsed && px < shut + (min - shut) * collapseAt) {
				gesture.collapsed = true;
				gesture.closing = true;
				gesture.opened = false;
				gesture.opening = false;
				if (gesture.time > 0) panel.frozen = gesture.shown;
				this.#spring(gesture, panel, collapseSpring, collapseShare, gesture.speed);
			} else if (gesture.collapsed && px >= shut + (min - shut) * expandAt) {
				gesture.collapsed = false;
				gesture.closing = false;
				gesture.opened = px < gesture.min;
				gesture.opening = gesture.time > 0;
				this.#spring(gesture, panel, expandSpring, catchUpShare, gesture.speed);
			}
		}
		this.#paint(gesture, panel);
	};

	/**
	 * Commits the drag once and reports it: collapsed, or the size within the limits. An edge left
	 * past a limit springs back to it.
	 */
	#up = (event: PointerEvent) => {
		const gesture = this.#gesture;
		const panel = this.panel;
		if (!gesture || !panel || gesture.committed !== null || event.pointerId !== gesture.pointerId) {
			return;
		}
		this.#release(gesture, panel, event.type === 'pointerup');
	};

	/**
	 * Ends the drag. A press that never moved changes nothing, except that a click opens a collapsed
	 * panel on the expand spring, and a press that stopped the size animation lets it go on.
	 */
	#release(gesture: Gesture, panel: ResizablePanelState, click: boolean) {
		this.dragging = false;
		this.#group.held = false;
		gesture.off();
		gesture.overlay.remove();
		if (gesture.node.hasPointerCapture(gesture.pointerId)) {
			gesture.node.releasePointerCapture(gesture.pointerId);
		}
		if (!gesture.moved) {
			const held = gesture.shown;
			gesture.committed = held;
			gesture.spring = null;
			this.#settle(gesture, panel);
			if (click && gesture.start.collapsed) panel.change({ collapsed: false });
			else if (gesture.interrupted) panel.move(held);
			return;
		}
		const spring = gesture.spring;
		const aimed = this.#target(gesture, panel);
		const velocity = spring ? spring.rate + (this.#follows(gesture) ? gesture.speed : 0) : 0;
		const size = panel.fromPx(clamp(gesture.px, gesture.min, gesture.max), gesture.total);
		gesture.committed = gesture.collapsed ? gesture.shut : panel.px(size, gesture.total);
		gesture.written = panel.change(
			gesture.collapsed ? { collapsed: true, size: gesture.start.size } : { collapsed: false, size }
		);
		// A spring under way turns toward the committed pixels from where the edge is.
		const target = this.#target(gesture, panel);
		if (Math.abs(target - (spring ? aimed : gesture.shown)) >= 0.5) {
			gesture.closing = gesture.collapsed;
			this.#spring(gesture, panel, collapseSpring, collapseShare, velocity);
		}
		this.#paint(gesture, panel);
		if (!gesture.spring) this.#settle(gesture, panel);
	}

	/**
	 * Hands the panel back to its size once the drag's motion has settled, and puts it at rest after
	 * a drag that moved it. A size or collapsed state the app set since the release, as a callback
	 * may, moves from where the drag left the panel.
	 */
	#settle(gesture: Gesture, panel: ResizablePanelState) {
		if (gesture.committed === null) return;
		cancelAnimationFrame(gesture.frame);
		if (this.#gesture === gesture) this.#gesture = null;
		this.progress = 0;
		this.line = null;
		panel.override = null;
		panel.dragCollapsed = null;
		panel.opacity = null;
		panel.frozen = null;
		panel.dragging = false;
		if (!gesture.moved) return;
		const { written, shown } = gesture;
		const now = panel.snapshot();
		if (written && (now.collapsed !== written.collapsed || now.size !== written.size)) {
			panel.move(shown);
		} else panel.rest();
	}

	/** Ends a drag at once: commits it if the pointer is still down, and stops its motion. */
	#stop() {
		const gesture = this.#gesture;
		const panel = this.panel;
		if (!gesture || !panel) return;
		if (gesture.committed === null) this.#release(gesture, panel, false);
		gesture.spring = null;
		this.#settle(gesture, panel);
	}

	#keydown = (event: KeyboardEvent) => {
		this.pressed = false;
		const panel = this.panel;
		if (!panel || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key === 'Enter') {
			if (!panel.collapsible) return;
			event.preventDefault();
			this.#stop();
			panel.change({ collapsed: !panel.collapsed });
			return;
		}
		const vertical = this.#group.vertical;
		const back = vertical ? 'ArrowUp' : 'ArrowLeft';
		const forward = vertical ? 'ArrowDown' : 'ArrowRight';
		if (![back, forward, 'Home', 'End'].includes(event.key)) return;
		event.preventDefault();
		this.#stop();
		// Home makes the panel as small as it gets, which for a collapsible panel is collapsed.
		if (event.key === 'Home' && panel.collapsible) {
			panel.change({ collapsed: true });
			return;
		}
		const room = this.#room(panel);
		if (!room) return;
		let px: number;
		if (event.key === 'Home') px = 0;
		else if (event.key === 'End') px = Infinity;
		else {
			const grow = (event.key === forward ? 1 : -1) * this.#sign();
			// A collapsed panel opens at its minimum, and only toward its own side.
			if (panel.collapsed && grow < 0) return;
			const step = panel.px(steps[panel.unit], room.total);
			px = panel.collapsed ? 0 : panel.px(panel.size, room.total) + grow * step;
		}
		const { min, max } = this.#limits(panel, room);
		panel.change({ collapsed: false, size: panel.fromPx(clamp(px, min, max), room.total) });
	};

	#reset = () => {
		const panel = this.panel;
		if (panel?.defaultSize === undefined) return;
		this.#stop();
		panel.change({ size: panel.defaultSize, collapsed: false });
	};

	attach = (node: HTMLElement) => {
		this.element = node;
		this.#group.order();
		const off = [
			on(node, 'pointerdown', this.#down),
			on(node, 'pointermove', this.#move),
			on(node, 'pointerup', this.#up),
			on(node, 'pointercancel', this.#up),
			on(node, 'lostpointercapture', this.#up),
			on(node, 'keydown', this.#keydown),
			on(node, 'blur', () => (this.pressed = false)),
			on(node, 'dblclick', this.#reset)
		];
		return () => {
			for (const stop of off) stop();
			this.#stop();
			if (this.element === node) this.element = null;
		};
	};
}

const [getGroupContext, setGroupContext] = createContext<ResizableGroupState>();

export { setGroupContext as setResizableGroup };

export function getResizableGroup(component: string): ResizableGroupState {
	try {
		return getGroupContext();
	} catch {
		throw new Error(`${component} must be inside Resizable.Group`);
	}
}
