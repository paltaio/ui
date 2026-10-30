import { on } from 'svelte/events';
import { isComposing } from '../keys/composition.js';
import { focusableSelector, tabindexSkips } from './tabbable.js';

export interface RovingOptions {
	/** Matches the element that holds one row's controls. */
	row: string;
	/** Matches the one element in a row that roves: the row's link or button. */
	target: string;
	/** Matches the target that is the tab stop while no row had focus, such as the selected one. */
	stop?: string;
	/** False while another mode owns the arrow keys. Read at each keydown. */
	active?: () => boolean;
}

interface RowFocusOptions {
	row: string;
	target: string;
}

/** The first target in a sibling row before or after `row`, in DOM order. */
function neighbour(row: Element, options: RowFocusOptions, forward: boolean) {
	const step = (el: Element) => (forward ? el.nextElementSibling : el.previousElementSibling);
	for (let el = step(row); el; el = step(el)) {
		if (!el.matches(options.row)) continue;
		const target = el.querySelector<HTMLElement>(options.target);
		if (target) return target;
	}
	return null;
}

/**
 * What a row knows about its place when focus enters it, for its teardown, which may run after the
 * row's DOM is gone and focus has fallen to `<body>`.
 */
class Place {
	before: HTMLElement | null = null;
	after: HTMLElement | null = null;
	/**
	 * Set when focus enters the row, cleared when it moves to an element outside the row. Focus
	 * that goes to nothing leaves it set: a removed element reports no `relatedTarget`, if the
	 * engine fires `focusout` for it at all.
	 */
	inside = false;

	record(row: Element, options: RowFocusOptions) {
		this.before = neighbour(row, options, false);
		this.after = neighbour(row, options, true);
		this.inside = true;
	}

	/**
	 * Called from the teardown of a removed row: with focus last inside it and now on nothing or
	 * still in `row`, focuses the row after it, else the row before it, else `fallback`. Returns
	 * whether it moved focus.
	 */
	handOff(row: Element, fallback?: () => HTMLElement | null | undefined) {
		if (!this.inside) return false;
		this.inside = false;
		const active = document.activeElement;
		if (active !== null && active !== document.body && !row.contains(active)) return false;
		const to =
			(this.after?.isConnected && this.after) ||
			(this.before?.isConnected && this.before) ||
			fallback?.();
		to?.focus();
		return !!to;
	}
}

/**
 * Keeps focus in the page when a row outside a roving list is removed while focus is inside it:
 * focus goes to the row after it, else the row before it. Listens on the row element. Call the
 * returned function from the row's teardown.
 */
export function rowFocus(row: HTMLElement, options: RowFocusOptions) {
	const place = new Place();
	const off = [
		on(row, 'focusin', () => place.record(row, options)),
		on(row, 'focusout', (event) => {
			const next = event.relatedTarget;
			if (next instanceof Node && !row.contains(next)) place.inside = false;
		})
	];
	return () => {
		for (const stop of off) stop();
		place.handOff(row);
	};
}

interface Row {
	node: HTMLElement;
	place: Place;
	/** The controls held out of the tab order, with the `tabindex` each had; null while not held. */
	held: Map<HTMLElement, string | null> | null;
}

/**
 * A list of rows that is one Tab stop. One row's target is in the tab order: the row focused last
 * while it is in the list, else the row whose target matches `stop`, else the first row. Up, Down,
 * Home and End on a target move focus between rows. The other controls of a row stay out of the
 * tab order while focus is outside that row. Reads DOM order, never layout.
 */
export class Roving {
	readonly #options: RovingOptions;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from DOM events, never reactively
	readonly #rows = new Map<Element, Row>();
	#container: HTMLElement | null = null;
	/** The row focused last; it stays the tab stop after focus leaves the list. */
	#last: Row | null = null;
	/** The row whose target is at `tabindex="0"`. */
	#stop: Row | null = null;

	constructor(options: RovingOptions) {
		this.#options = options;
	}

	#targetOf(row: Row) {
		return row.node.querySelector<HTMLElement>(this.#options.target);
	}

	/** The registered rows in the list, in DOM order. */
	#ordered() {
		if (!this.#container) return [];
		return [...this.#container.querySelectorAll(this.#options.row)].flatMap(
			(node) => this.#rows.get(node) ?? []
		);
	}

	/** The row focused last, else the first row whose target matches `stop`, else the first row. */
	#findStop() {
		if (this.#last) return this.#last;
		const container = this.#container;
		if (!container) return null;
		const stop = this.#options.stop;
		if (stop) {
			for (const target of container.querySelectorAll(stop)) {
				const row = this.#rowOf(target);
				if (row && this.#targetOf(row) === target) return row;
			}
		}
		for (const node of container.querySelectorAll(this.#options.row)) {
			const row = this.#rows.get(node);
			if (row) return row;
		}
		return null;
	}

	#setTabIndex(row: Row | null, value: number) {
		const target = row && this.#targetOf(row);
		if (target && target.tabIndex !== value) target.tabIndex = value;
	}

	/** Moves `tabindex="0"` to the tab stop row's target, from the one that had it. */
	#sync() {
		const stop = this.#findStop();
		if (stop !== this.#stop) this.#setTabIndex(this.#stop, -1);
		this.#stop = stop;
		this.#setTabIndex(stop, 0);
	}

	/**
	 * Call when the row that `stop` matches may have changed, such as a new selection, so the tab
	 * stop follows it while no row had focus. Pass a new target, or an element in its row, to give
	 * it the roving `tabindex`.
	 */
	update(node?: Element) {
		const row = this.#rowOf(node ?? null);
		if (row) this.#setTabIndex(row, -1);
		this.#sync();
	}

	/**
	 * Call with an element in a row when controls may have been added to that row: while focus is
	 * outside the row, its controls are collected again and held out of the tab order.
	 */
	refresh(node: Element) {
		const row = this.#rowOf(node);
		if (!row || row.node.contains(document.activeElement)) return;
		this.#release(row);
		this.#hold(row);
	}

	#hold(row: Row) {
		if (row.held) return;
		const target = this.#targetOf(row);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from DOM events, never reactively
		const held = new Map<HTMLElement, string | null>();
		for (const control of row.node.querySelectorAll<HTMLElement>(focusableSelector)) {
			if (control === target || tabindexSkips(control)) continue;
			held.set(control, control.getAttribute('tabindex'));
			control.tabIndex = -1;
		}
		row.held = held;
	}

	#release(row: Row) {
		const held = row.held;
		if (!held) return;
		row.held = null;
		for (const [control, tabindex] of held) {
			if (tabindex === null) control.removeAttribute('tabindex');
			else control.setAttribute('tabindex', tabindex);
		}
	}

	#rowOf(node: EventTarget | null) {
		if (!(node instanceof Element)) return undefined;
		const element = node.closest(this.#options.row);
		return element ? this.#rows.get(element) : undefined;
	}

	#focus(row: Row | undefined) {
		if (!row) return;
		this.#last = row;
		this.#sync();
		this.#targetOf(row)?.focus();
	}

	#move(by: (rows: Row[], index: number) => Row | undefined) {
		const rows = this.#ordered();
		const stop = this.#findStop();
		this.#focus(by(rows, stop ? rows.indexOf(stop) : -1));
	}

	/** Focuses the row after the tab stop row. Nothing at the end. */
	focusNext() {
		this.#move((rows, index) => rows[index + 1]);
	}

	/** Focuses the row before the tab stop row. Nothing at the start. */
	focusPrevious() {
		this.#move((rows, index) => rows[index - 1]);
	}

	focusFirst() {
		this.#move((rows) => rows[0]);
	}

	focusLast() {
		this.#move((rows) => rows.at(-1));
	}

	#keydown(event: KeyboardEvent) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		if (isComposing(event) || this.#options.active?.() === false) return;
		const row = this.#rowOf(event.target);
		if (!row || event.target !== this.#targetOf(row)) return;
		const rows = this.#ordered();
		const index = rows.indexOf(row);
		const { key } = event;
		let to: Row | undefined;
		if (key === 'ArrowDown') to = rows[index + 1];
		else if (key === 'ArrowUp') to = rows[index - 1];
		else if (key === 'Home') to = rows[0];
		else if (key === 'End') to = rows.at(-1);
		else return;
		event.preventDefault();
		if (to && to !== row) this.#focus(to);
	}

	#focusin(event: FocusEvent) {
		const row = this.#rowOf(event.target);
		if (!row) return;
		for (const other of this.#rows.values()) if (other !== row) other.place.inside = false;
		row.place.record(row.node, this.#options);
		this.#release(row);
		if (this.#last !== row) {
			this.#last = row;
			this.#sync();
		}
	}

	#focusout(event: FocusEvent) {
		const row = this.#rowOf(event.target);
		const next = event.relatedTarget;
		if (!row || (next instanceof Node && row.node.contains(next))) return;
		this.#hold(row);
		if (next instanceof Node) row.place.inside = false;
	}

	/** Listeners for the list element, while it is in the DOM. Returns their cleanup. */
	attach = (container: HTMLElement) => {
		this.#container = container;
		this.#sync();
		const off = [
			on(container, 'keydown', (event) => this.#keydown(event)),
			on(container, 'focusin', (event) => this.#focusin(event)),
			on(container, 'focusout', (event) => this.#focusout(event)),
			// Some engines do not focus a link or button on a click.
			on(container, 'click', (event) => {
				const row = this.#rowOf(event.target);
				const target = row && this.#targetOf(row);
				if (!row || !target || !(event.target instanceof Node) || !target.contains(event.target))
					return;
				this.#last = row;
				this.#sync();
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.#container === container) this.#container = null;
		};
	};

	/**
	 * Adds a row element. Its controls other than the target leave the tab order until focus enters
	 * it. The returned function removes it; called from the row's teardown, it hands focus that was
	 * in the removed row to the row after it, else the row before it, else the tab stop.
	 */
	register(node: HTMLElement) {
		const row: Row = { node, place: new Place(), held: null };
		this.#rows.set(node, row);
		if (!node.contains(document.activeElement)) this.#hold(row);
		this.#setTabIndex(row, -1);
		this.#sync();
		return () => {
			if (this.#rows.get(node) !== row) return;
			this.#rows.delete(node);
			this.#release(row);
			if (this.#last === row) this.#last = null;
			if (this.#stop === row) this.#stop = null;
			const moved = row.place.handOff(node, () => {
				const stop = this.#findStop();
				return stop && this.#targetOf(stop);
			});
			if (!moved) this.#sync();
		};
	}
}
