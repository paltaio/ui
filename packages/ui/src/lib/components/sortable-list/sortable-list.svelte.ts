import { createContext, tick } from 'svelte';
import { on } from 'svelte/events';
import type { Messages } from '../../config/messages.js';
import { formatCount } from '../../format/count.js';
import { springEasing } from '../../motion/spring.js';
import { milliseconds } from '../../motion/time.js';
import type { SortableListMove } from './types.js';

/** Pixels the pointer moves before a press on a handle counts as a drag rather than a click. */
const slop = 3;
/** Within this many pixels of the edge of its scroll container a drag scrolls it. */
const edge = 40;
/** The most pixels a drag scrolls per frame, with the pointer at or past the edge. */
const fastest = 16;
/** A moved row settles into its slot on a spring that passes it by well under 1%. */
const settleEasing = springEasing({ damping: 0.9, frequency: 9 }, 0);

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** A copy of `items` with the item at `from` moved to `to`. */
export function reordered<T>(items: readonly T[], from: number, to: number): T[] {
	const next = items.slice();
	next.splice(to, 0, ...next.splice(from, 1));
	return next;
}

/** The nearest element around `node` that scrolls vertically, else the page. */
function scroller(node: Element) {
	const { body, documentElement } = node.ownerDocument;
	for (let parent = node.parentElement; parent; parent = parent.parentElement) {
		if (parent === body || parent === documentElement) break;
		const { overflowY } = getComputedStyle(parent);
		const scrolls = overflowY === 'auto' || overflowY === 'scroll';
		if (scrolls && parent.scrollHeight > parent.clientHeight) return parent;
	}
	return node.ownerDocument.scrollingElement;
}

export interface SortableListOptions {
	/** The keys of the items, in order. */
	readonly keys: readonly string[];
	readonly disabled: boolean;
	readonly messages: Messages;
	readonly locale: string;
	/** Called when the user moves the item at `from` to `to`. */
	reorder(from: number, to: number): void;
}

/** A row of the list, shared by its item and the handle inside it. */
export interface SortableRow {
	readonly key: string;
	/** The label of the row's handle, while it has one. */
	label: (() => string) | null;
}

/** A press on a handle, until it ends. */
interface Gesture {
	key: string;
	node: HTMLElement;
	pointerId: number;
	/** The pointer's distance from the top of the list at the press. */
	start: number;
	/** The pointer's client y when it last moved. */
	y: number;
	moved: boolean;
	/** The top and bottom of each row when the drag began, from the top of the list. */
	layout: { top: number; bottom: number }[];
	scroller: Element | null;
	frame: number;
	off: (() => void)[];
}

/** The drag a press becomes once the pointer moves. */
interface Drag {
	key: string;
	/** The keys of the items when the drag began. */
	keys: string[];
	/** The index the row left, and the index it would drop at. */
	from: number;
	target: number;
	/** Pixels the row shows below its place. */
	offset: number;
	/** The top of the slot the row would drop into, from the top of the list, and its height. */
	slot: number;
	size: number;
	/** Pixels the rows the dragged row passes move out of its way. */
	step: number;
}

export class SortableListState {
	readonly #options: SortableListOptions;
	/** The id of the element with the keyboard instructions that describes each handle. */
	readonly instructionsId: string;
	/** The rows with their elements, in the order they mounted. */
	readonly #rows: { row: SortableRow; node: HTMLElement }[] = [];
	/** The slides the last reorder started. */
	#animations: Animation[] = [];
	node: HTMLElement | null = null;
	/** The key of the item the keyboard holds. */
	picked: string | null = $state(null);
	/** The index the held item shows at. */
	#to = $state(0);
	/** The drag of a row by a pointer. */
	drag: Drag | null = $state(null);
	/** The key of a dropped row while it settles into its slot. */
	settling: string | null = $state(null);
	#settle: Animation | null = null;
	/** The text of the live region. */
	status = $state('');
	#gesture: Gesture | null = null;
	/** Set while an update moves rows, which may take the focus out of one for a moment. */
	#moving = false;

	constructor(instructionsId: string, options: SortableListOptions) {
		this.instructionsId = instructionsId;
		this.#options = options;
	}

	get disabled() {
		return this.#options.disabled;
	}

	/** The move the list shows while the keyboard holds an item, or null. */
	get preview(): SortableListMove | null {
		const { keys, disabled } = this.#options;
		if (this.picked === null || disabled) return null;
		const from = keys.indexOf(this.picked);
		return from < 0 ? null : { from, to: Math.min(this.#to, keys.length - 1) };
	}

	/** Whether the item is held by the keyboard or dragged by a pointer. */
	dragging(key: string) {
		return key === this.picked || key === this.drag?.key;
	}

	/** Whether the row shows raised: held, dragged, or settling after a drag. */
	lifted(key: string) {
		return this.dragging(key) || key === this.settling;
	}

	/**
	 * The pixels a row shows away from its place during a drag: the dragged row with the pointer,
	 * and the rows between its place and its target out of its way.
	 */
	shift(key: string, index: number) {
		const drag = this.drag;
		if (!drag) return 0;
		if (key === drag.key) return drag.offset;
		const { from, target: to, step } = drag;
		if (from < to && index > from && index <= to) return -step;
		if (to < from && index >= to && index < from) return step;
		return 0;
	}

	/** Whether the items still have the keys, in the order, they had when the drag began. */
	#current(drag: Drag) {
		const { keys } = this.#options;
		return keys.length === drag.keys.length && keys.every((key, index) => key === drag.keys[index]);
	}

	#find(key: string) {
		return this.#rows.find(({ row }) => row.key === key);
	}

	#announce(message: string, key: string, index: number) {
		const { keys, locale } = this.#options;
		const found = this.#find(key);
		const values: Record<string, string> = {
			item: found?.row.label?.() ?? found?.node.textContent?.trim() ?? '',
			position: formatCount(index + 1, locale),
			count: formatCount(keys.length, locale)
		};
		this.status = message.replace(/\{(item|position|count)\}/g, (_, name: string) => values[name]);
	}

	/**
	 * Runs an update that reorders rows, and slides each row that moved from where it showed to its
	 * new place. Focus and the selection in a text field that the move of a row took away go back.
	 * `settle` is a dropped row, raised until it settles; `reveal` is a row to scroll into view.
	 */
	async #flip(update: () => void, { settle, reveal }: { settle?: string; reveal?: string } = {}) {
		const list = this.node;
		if (!list) {
			update();
			return;
		}
		const rows = this.#rows.slice();
		const tops = () => {
			const origin = list.getBoundingClientRect().top;
			return rows.map(({ node }) => node.getBoundingClientRect().top - origin);
		};
		const before = tops();
		const active = document.activeElement;
		const focus = active instanceof HTMLElement && list.contains(active) ? active : null;
		const field =
			focus instanceof HTMLInputElement || focus instanceof HTMLTextAreaElement ? focus : null;
		const start = field?.selectionStart ?? null;
		const end = field?.selectionEnd ?? start;
		const direction = field?.selectionDirection ?? undefined;
		for (const animation of this.#animations) animation.cancel();
		this.#animations = [];
		this.#moving = true;
		if (settle !== undefined) this.settling = settle;
		update();
		await tick();
		this.#moving = false;
		if (focus?.isConnected && document.activeElement !== focus) {
			focus.focus({ preventScroll: true });
			if (field && start !== null && end !== null) field.setSelectionRange(start, end, direction);
		}
		if (reveal !== undefined) this.#find(reveal)?.node.scrollIntoView({ block: 'nearest' });
		const style = getComputedStyle(list);
		const time = milliseconds(style.getPropertyValue('--palta-sortable-list-settle'));
		const after = tops();
		let settling: Animation | null = null;
		for (const [index, { row, node }] of rows.entries()) {
			const distance = before[index] - after[index];
			if (!node.isConnected || !(time > 0) || Math.abs(distance) < 0.5) continue;
			const animation = node.animate(
				{ translate: [`0 ${distance}px`, '0 0'] },
				{ duration: time, easing: settleEasing }
			);
			this.#animations.push(animation);
			if (row.key === settle) settling = animation;
		}
		if (settle === undefined) return;
		this.#settle = settling;
		const clear = () => {
			if (this.#settle !== settling) return;
			this.#settle = null;
			this.settling = null;
		};
		if (settling) settling.finished.then(clear, clear);
		else clear();
	}

	/** Moves the item to `to`, kept within the list, for a control of the app. */
	move(key: string, to: number) {
		const { keys, messages } = this.#options;
		const from = keys.indexOf(key);
		if (this.disabled || this.#gesture?.moved || from < 0) return;
		const target = clamp(to, 0, keys.length - 1);
		if (target === from) return;
		void this.#flip(() => this.#options.reorder(from, target));
		this.#announce(messages.reorderMoved, key, target);
	}

	#drop() {
		const preview = this.preview;
		const key = this.picked;
		this.picked = null;
		if (!preview || key === null) return;
		if (preview.from !== preview.to) this.#options.reorder(preview.from, preview.to);
		this.#announce(this.#options.messages.reorderDropped, key, preview.to);
	}

	#cancel() {
		const preview = this.preview;
		const key = this.picked;
		if (!preview || key === null) {
			this.picked = null;
			return;
		}
		void this.#flip(() => (this.picked = null));
		this.#announce(this.#options.messages.reorderCanceled, key, preview.from);
	}

	#keydown(event: KeyboardEvent, key: string, disabled: boolean) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		if (this.#gesture?.moved) {
			// A press focuses the handle, so Escape during a drag reaches it, and goes no further: an
			// enclosing dialog stays open.
			if (event.key !== 'Escape') return;
			event.preventDefault();
			event.stopPropagation();
			this.#end(false);
			return;
		}
		if (this.disabled) return;
		const { keys, messages } = this.#options;
		const preview = this.picked === key ? this.preview : null;
		const press = event.key === ' ' || event.key === 'Enter';
		if (!preview) {
			if (!press || disabled) return;
			event.preventDefault();
			const index = keys.indexOf(key);
			if (event.repeat || index < 0) return;
			this.picked = key;
			this.#to = index;
			this.#announce(messages.reorderPickedUp, key, index);
			return;
		}
		let to: number;
		switch (event.key) {
			case 'ArrowUp':
				to = preview.to - 1;
				break;
			case 'ArrowDown':
				to = preview.to + 1;
				break;
			case 'Home':
				to = 0;
				break;
			case 'End':
				to = keys.length - 1;
				break;
			case 'Escape':
				event.preventDefault();
				this.#cancel();
				return;
			case 'Tab':
				// Focus moves on as usual, and the item stays where it is.
				this.#drop();
				return;
			default:
				if (!press) return;
				event.preventDefault();
				if (!event.repeat) this.#drop();
				return;
		}
		event.preventDefault();
		to = clamp(to, 0, keys.length - 1);
		if (to === preview.to) return;
		void this.#flip(() => (this.#to = to), { reveal: key });
		this.#announce(messages.reorderMoved, key, to);
	}

	#down(event: PointerEvent, key: string, node: HTMLElement, disabled: boolean) {
		if (event.button !== 0 || !event.isPrimary || this.disabled || this.#gesture || !this.node) {
			return;
		}
		// No text selection or native drag starts from the press.
		event.preventDefault();
		if (this.picked !== null) this.#drop();
		// Safari does not focus a pressed button, and the keys work from the handle afterwards.
		node.focus({ preventScroll: true, focusVisible: false });
		if (disabled) return;
		try {
			node.setPointerCapture(event.pointerId);
		} catch {
			// Only an active pointer can be captured, which the one of a dispatched event may not be.
		}
		this.#gesture = {
			key,
			node,
			pointerId: event.pointerId,
			start: event.clientY - this.node.getBoundingClientRect().top,
			y: event.clientY,
			moved: false,
			layout: [],
			scroller: null,
			frame: 0,
			off: []
		};
	}

	#move(event: PointerEvent) {
		const gesture = this.#gesture;
		const list = this.node;
		if (!gesture || !list || event.pointerId !== gesture.pointerId) return;
		gesture.y = event.clientY;
		if (gesture.moved) return;
		const y = event.clientY - list.getBoundingClientRect().top;
		if (Math.abs(y - gesture.start) >= slop) this.#begin(gesture, list);
	}

	/** Lifts the row once the pointer has moved far enough, and follows the pointer each frame. */
	#begin(gesture: Gesture, list: HTMLElement) {
		const { keys, messages } = this.#options;
		const from = keys.indexOf(gesture.key);
		if (from < 0) return;
		for (const animation of this.#animations) animation.finish();
		this.#animations = [];
		const top = list.getBoundingClientRect().top;
		gesture.layout = keys.map((key) => {
			const box = this.#find(key)?.node.getBoundingClientRect();
			return box ? { top: box.top - top, bottom: box.bottom - top } : { top: 0, bottom: 0 };
		});
		gesture.moved = true;
		gesture.scroller = scroller(list);
		const { layout } = gesture;
		const own = layout[from];
		const size = own.bottom - own.top;
		const gap = layout.length > 1 ? layout[1].top - layout[0].bottom : 0;
		this.drag = {
			key: gesture.key,
			keys: keys.slice(),
			from,
			target: from,
			offset: 0,
			slot: own.top,
			size,
			step: size + gap
		};
		// Switching to another window ends the drag with the row back in its place.
		gesture.off = [on(window, 'blur', () => this.#end(false))];
		const frame = () => {
			const drag = this.drag;
			if (!drag) return;
			// The app changed the items, so the layout measured at the start no longer holds.
			if (!this.#current(drag)) {
				this.#end(false);
				return;
			}
			this.#scroll(gesture, list);
			this.#follow(gesture, drag, list);
			gesture.frame = requestAnimationFrame(frame);
		};
		gesture.frame = requestAnimationFrame(frame);
		this.#announce(messages.reorderPickedUp, gesture.key, from);
	}

	/**
	 * Shows the dragged row at the pointer, kept within the list, and targets the slot whose top is
	 * closest to the row's top, which suits rows of any height.
	 */
	#follow(gesture: Gesture, drag: Drag, list: HTMLElement) {
		const { layout } = gesture;
		const { from, size } = drag;
		const own = layout[from];
		const y = gesture.y - list.getBoundingClientRect().top;
		const top = clamp(
			own.top + y - gesture.start,
			layout[0].top,
			layout[layout.length - 1].bottom - size
		);
		drag.offset = top - own.top;
		const slotTop = (index: number) =>
			index > from ? layout[index].bottom - size : layout[index].top;
		let target = from;
		for (const index of layout.keys()) {
			if (Math.abs(top - slotTop(index)) < Math.abs(top - slotTop(target))) target = index;
		}
		if (target === drag.target) return;
		drag.target = target;
		drag.slot = slotTop(target);
		this.#announce(this.#options.messages.reorderMoved, gesture.key, target);
	}

	/**
	 * Scrolls the container while the pointer is near or past its top or bottom edge and the list
	 * goes on past that edge, faster the closer the pointer is to the edge.
	 */
	#scroll(gesture: Gesture, list: HTMLElement) {
		const container = gesture.scroller;
		if (!container) return;
		const box =
			container === container.ownerDocument.scrollingElement
				? { top: 0, bottom: window.innerHeight }
				: container.getBoundingClientRect();
		const area = list.getBoundingClientRect();
		const y = gesture.y;
		const speed = (depth: number) => Math.ceil(fastest * Math.min(depth / edge, 1));
		if (y < box.top + edge && area.top < box.top) {
			container.scrollTop -= speed(box.top + edge - y);
		} else if (y > box.bottom - edge && area.bottom > box.bottom) {
			container.scrollTop += speed(y - box.bottom + edge);
		}
	}

	/**
	 * Ends a press: a drag drops its row at the target, or puts it back when `commit` is false or the
	 * items changed since the drag began.
	 */
	#end(commit: boolean) {
		const gesture = this.#gesture;
		if (!gesture) return;
		this.#gesture = null;
		cancelAnimationFrame(gesture.frame);
		for (const stop of gesture.off) stop();
		if (gesture.node.hasPointerCapture(gesture.pointerId)) {
			gesture.node.releasePointerCapture(gesture.pointerId);
		}
		const drag = this.drag;
		if (!drag) return;
		const { key, from, target: to } = drag;
		const drop = commit && this.#current(drag);
		const reorder = drop && to !== from && !this.disabled;
		void this.#flip(
			() => {
				this.drag = null;
				if (reorder) this.#options.reorder(from, to);
			},
			{ settle: key }
		);
		const { keys, messages } = this.#options;
		// A row the app removed during the drag gets no announcement.
		const position = reorder ? to : keys.indexOf(key);
		if (position < 0) return;
		this.#announce(drop ? messages.reorderDropped : messages.reorderCanceled, key, position);
	}

	#up(event: PointerEvent, commit: boolean) {
		if (event.pointerId === this.#gesture?.pointerId) this.#end(commit);
	}

	/** Adds a row until the returned function runs. */
	addRow(row: SortableRow, node: HTMLElement) {
		const entry = { row, node };
		this.#rows.push(entry);
		return () => {
			const index = this.#rows.indexOf(entry);
			if (index >= 0) this.#rows.splice(index, 1);
		};
	}

	/**
	 * Adds a row's handle and its listeners until the returned function runs. While `disabled`
	 * returns true, the handle neither drags the row nor lets the keys pick it up.
	 */
	attachHandle(row: SortableRow, node: HTMLElement, label: () => string, disabled: () => boolean) {
		const { key } = row;
		row.label = label;
		const off = [
			on(node, 'pointerdown', (event) => this.#down(event, key, node, disabled())),
			on(node, 'pointermove', (event) => this.#move(event)),
			on(node, 'pointerup', (event) => this.#up(event, true)),
			on(node, 'pointercancel', (event) => this.#up(event, false)),
			on(node, 'lostpointercapture', (event) => this.#up(event, false)),
			on(node, 'keydown', (event) => this.#keydown(event, key, disabled())),
			// Focus that leaves the handle drops the item, unless a reorder moved the row under it.
			on(node, 'blur', () => {
				if (this.picked === key && !this.#moving) this.#drop();
			})
		];
		return () => {
			for (const stop of off) stop();
			if (row.label === label) row.label = null;
			if (this.#gesture?.node === node) this.#end(false);
			if (this.picked === key) this.picked = null;
		};
	}

	/** Attachment for the list element. */
	attach = (node: HTMLElement) => {
		this.node = node;
		return () => {
			if (this.node === node) this.node = null;
			this.#end(false);
			for (const animation of this.#animations) animation.cancel();
			this.#animations = [];
		};
	};
}

const [getListContext, setSortableList] = createContext<SortableListState>();
const [getItemContext, setSortableItem] = createContext<SortableRow>();

export { setSortableItem, setSortableList };

export function getSortableList(component: string): SortableListState {
	try {
		return getListContext();
	} catch {
		throw new Error(`${component} must be inside SortableList.Root`);
	}
}

export function getSortableItem(component: string): SortableRow {
	try {
		return getItemContext();
	} catch {
		throw new Error(`${component} must be inside the item snippet of SortableList.Root`);
	}
}
