import { createContext, untrack } from 'svelte';
import { on } from 'svelte/events';
import { SvelteMap } from 'svelte/reactivity';
import { focusableSelector, tabindexSkips } from '../../focus/tabbable.js';
import { isComposing } from '../../keys/composition.js';
import { Typeahead } from '../../overlay/list.js';

export interface TreeOptions {
	readonly selected: string | undefined;
	/** Called when the user selects a row. */
	setSelected(value: string): void;
	readonly expanded: readonly string[];
	/** Called when the user opens or closes rows. */
	setExpanded(expanded: string[]): void;
}

export interface TreeItemOptions {
	readonly value: string;
	readonly label: string | undefined;
	readonly disabled: boolean;
	readonly hasChildren: boolean;
	readonly loading: boolean;
	/** Whether the item has an `empty` message. */
	readonly empty: boolean;
	/** Whether the item has an `error` message. */
	readonly error: boolean;
}

/** The parts of an item that hold controls: the row content and the message under the row. */
const controlHostSelector =
	'[data-slot="tree-content"], [data-slot="tree-empty"], [data-slot="tree-error"]';

const groupSelector = '[data-slot="tree-group"]';

/** The tree or an item, with the items one level down. */
class Branch {
	/** The items one level down, in document order. */
	items: TreeItemState[] = $state.raw([]);
	/** Whether the tree has read `items` from the DOM; before that it is empty, rendered or not. */
	itemsRead = $state(false);
}

export class TreeState extends Branch {
	readonly #options: TreeOptions;
	/** Every mounted item, by its element. */
	readonly #nodes = new SvelteMap<Element, TreeItemState>();
	readonly #typeahead = new Typeahead();
	node: HTMLElement | null = null;
	/** The item that holds focus, on its row or on a control in its row. */
	focused: TreeItemState | null = $state(null);
	/**
	 * `focused`, outside the reactive graph. A row's teardown reads this: state read while an effect
	 * is destroyed gives its value from before the update, and the update that removes a row can be
	 * the one that moved focus onto it.
	 */
	#holder: TreeItemState | null = null;
	/**
	 * The element in the tree that has focus, and its item. After focus falls to nothing it is kept
	 * until the next DOM change in the tree, which may be the one that removed the element.
	 */
	#last: { element: Element; item: TreeItemState } | null = null;

	constructor(options: TreeOptions) {
		super();
		this.#options = options;
	}

	#setFocused(item: TreeItemState | null) {
		this.focused = this.#holder = item;
	}

	get selected() {
		return this.#options.selected;
	}

	isExpanded(value: string) {
		return this.#options.expanded.includes(value);
	}

	/**
	 * The one row in the tab order: the focused row while focus is in the tree, else the selected
	 * row when it shows, else the first row.
	 */
	readonly tabStop: TreeItemState | null = $derived.by(() => {
		if (this.focused?.visible) return this.focused;
		const selected = this.selected;
		for (const item of this.#nodes.values()) {
			if (item.value === selected && item.visible) return item;
		}
		return this.items[0] ?? null;
	});

	select(item: TreeItemState) {
		if (!item.disabled && item.value !== this.selected) this.#options.setSelected(item.value);
	}

	setOpen(item: TreeItemState, open: boolean) {
		const expanded = this.#options.expanded;
		if (expanded.includes(item.value) === open) return;
		this.#options.setExpanded(
			open ? [...expanded, item.value] : expanded.filter((value) => value !== item.value)
		);
	}

	/** Opens every closed parent on the level of the item. */
	#openSiblings(item: TreeItemState) {
		const closed = item.owner.items.filter((sibling) => sibling.branch && !sibling.expanded);
		if (closed.length === 0) return;
		this.#options.setExpanded([...this.#options.expanded, ...closed.map((s) => s.value)]);
	}

	/** Adds a mounted item until the returned function runs. */
	register(item: TreeItemState, node: HTMLElement) {
		item.node = node;
		this.#nodes.set(node, item);
		return () => {
			this.#nodes.delete(node);
			if (this.#holder === item) this.#setFocused(null);
		};
	}

	/**
	 * Reads the items of each touched level from the elements under it, and holds the controls
	 * added to rows without focus. Runs once per batch of DOM changes.
	 */
	#update(records: MutationRecord[]) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local to one pass, never read reactively
		const levels = new Set<Element>();
		for (const record of records) {
			const target = record.target;
			if (!(target instanceof Element)) continue;
			if (target === this.node || target.matches(groupSelector)) levels.add(target);
			if (record.addedNodes.length === 0) continue;
			const host = target.closest(controlHostSelector)?.closest('[role="treeitem"]');
			const owner = host && this.#nodes.get(host);
			if (owner && !owner.isFocused) owner.controlsAdded++;
			// Levels inside an added subtree changed without a record of their own.
			for (const added of record.addedNodes) {
				if (!(added instanceof Element)) continue;
				if (added.matches(groupSelector)) levels.add(added);
				for (const group of added.querySelectorAll(groupSelector)) levels.add(group);
			}
		}
		for (const level of levels) this.#read(level);
		this.#refocus();
	}

	/** Sets the items of the tree element or a group to the items among its children. */
	#read(level: Element) {
		const host = level.closest('[role="treeitem"]');
		const owner = level === this.node ? this : host && this.#nodes.get(host);
		if (!owner) return;
		const items = [...level.children].flatMap((child) => this.#nodes.get(child) ?? []);
		items.forEach((item, index) => (item.posinset = index + 1));
		const same =
			items.length === owner.items.length && items.every((item, i) => item === owner.items[i]);
		if (!same) owner.items = items;
		owner.itemsRead = true;
	}

	/**
	 * Moves focus that fell to nothing with a removed element to the row it was in: a control in a
	 * row or a message hands it to the row, and a removed row to its parent, else to the tab stop.
	 */
	#refocus() {
		const last = this.#last;
		if (!last) return;
		if (last.element.isConnected) {
			if (!this.#holder) this.#last = null;
			return;
		}
		this.#last = null;
		const active = document.activeElement;
		if (active !== null && active !== document.body) return;
		const row = last.item.node?.isConnected ? last.item : last.item.parent;
		(row?.node?.isConnected ? row.node : this.tabStop?.node)?.focus({ preventScroll: true });
	}

	/** The rows that show, in document order. */
	#rows() {
		if (!this.node) return [];
		return [...this.node.querySelectorAll<HTMLElement>('[role="treeitem"]')].flatMap((node) => {
			const item = this.#nodes.get(node);
			return item?.visible ? [item] : [];
		});
	}

	#keydown(event: KeyboardEvent) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		if (isComposing(event)) return;
		const item = event.target instanceof HTMLElement ? this.#nodes.get(event.target) : undefined;
		if (!item?.node) return;
		const rows = this.#rows();
		const index = rows.indexOf(item);
		// The arrows follow the layout: in right-to-left text the children open toward the left.
		const rtl = item.node.matches(':dir(rtl)');
		const { key } = event;
		let target: TreeItemState | undefined;
		if (key === 'ArrowDown') target = rows[index + 1];
		else if (key === 'ArrowUp') target = rows[index - 1];
		else if (key === 'Home') target = rows[0];
		else if (key === 'End') target = rows.at(-1);
		else if (key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
			if (item.branch && !item.expanded) this.setOpen(item, true);
			else if (item.branch) target = item.items[0];
		} else if (key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
			if (item.branch && item.expanded) this.setOpen(item, false);
			else target = item.parent ?? undefined;
		} else if (key === 'Enter' || (key === ' ' && !this.#typeahead.typing)) this.select(item);
		else if (key === '*') this.#openSiblings(item);
		else if (key.length === 1) {
			this.#typeahead.type(key);
			target = this.#typeahead.match(rows, index, (row) => row.text);
		} else return;
		event.preventDefault();
		// The focusin listener scrolls the row into view, not the item with its open children.
		target?.node?.focus({ preventScroll: true });
	}

	/** The item whose row a click landed on, unless it landed on a control in the row. */
	#hit(event: MouseEvent) {
		if (event.defaultPrevented || !(event.target instanceof Element)) return;
		const row = event.target.closest('[data-slot="tree-row"]');
		const item = row?.parentElement ? this.#nodes.get(row.parentElement) : undefined;
		if (!row || !item) return;
		// A control in the row, such as an actions menu button, takes the click.
		const control = event.target.closest(focusableSelector);
		if (control && row.contains(control)) return;
		return { item, chevron: event.target.closest('[data-slot="tree-chevron"]') !== null };
	}

	/** Listeners for the tree element, attached while it is in the DOM. */
	attach = (node: HTMLElement) => {
		this.node = node;
		const observer = new MutationObserver((records) => this.#update(records));
		observer.observe(node, { childList: true, subtree: true });
		untrack(() => {
			for (const level of [node, ...node.querySelectorAll(groupSelector)]) this.#read(level);
		});
		const off = [
			on(node, 'keydown', (event) => this.#keydown(event)),
			on(node, 'click', (event) => {
				const hit = this.#hit(event);
				if (!hit) return;
				if (hit.chevron && hit.item.branch) this.setOpen(hit.item, !hit.item.expanded);
				else this.select(hit.item);
			}),
			on(node, 'dblclick', (event) => {
				const hit = this.#hit(event);
				if (hit && !hit.chevron && hit.item.branch) this.setOpen(hit.item, !hit.item.expanded);
			}),
			on(node, 'focusin', (event) => {
				const target = event.target instanceof Element ? event.target : null;
				const host = target?.closest('[role="treeitem"]');
				const item = (host && this.#nodes.get(host)) || null;
				this.#setFocused(item);
				this.#last = target && item && { element: target, item };
				// An item holds its open children, so focus can leave its row out of view.
				if (host && host === event.target) {
					host
						.querySelector(':scope > [data-slot="tree-row"]')
						?.scrollIntoView({ block: 'nearest' });
				}
			}),
			on(node, 'focusout', (event) => {
				const next = event.relatedTarget;
				if (next instanceof Node && node.contains(next)) return;
				// Focus that goes to nothing may go with an element about to be removed: Chrome reports
				// it before the removal.
				if (next !== null) this.#last = null;
				this.#setFocused(null);
			})
		];
		return () => {
			observer.disconnect();
			for (const stop of off) stop();
			this.#typeahead.clear();
			if (this.node === node) this.node = null;
		};
	};
}

export class TreeItemState extends Branch {
	readonly tree: TreeState;
	readonly parent: TreeItemState | null;
	/** 1 for the items at the top. */
	readonly level: number;
	readonly #options: TreeItemOptions;
	node: HTMLElement | null = null;
	/** The position among the items one level up, from 1; 0 until the tree reads it. */
	posinset = $state(0);
	/**
	 * Counts the times nodes were added to the row content or the message while the row had no
	 * focus.
	 */
	controlsAdded = $state(0);
	readonly isFocused: boolean;

	constructor(tree: TreeState, parent: TreeItemState | null, options: TreeItemOptions) {
		super();
		this.tree = tree;
		this.parent = parent;
		this.level = parent ? parent.level + 1 : 1;
		this.#options = options;
		this.isFocused = $derived(this.tree.focused === this);
	}

	/** The tree or item this item is one level under. */
	get owner(): Branch {
		return this.parent ?? this.tree;
	}

	get value() {
		return this.#options.value;
	}

	get disabled() {
		return this.#options.disabled;
	}

	get loading() {
		return this.#options.loading;
	}

	/** Whether the item is a parent: it has children, will once they load, or has a message. */
	get branch() {
		const options = this.#options;
		return (
			options.hasChildren ||
			options.loading ||
			options.empty ||
			options.error ||
			this.items.length > 0
		);
	}

	get expanded() {
		return this.tree.isExpanded(this.value);
	}

	/**
	 * Waiting for children: loading, or an open lazy parent with no error in which the tree read no
	 * children.
	 */
	get busy() {
		const options = this.#options;
		return (
			options.loading ||
			(this.expanded &&
				options.hasChildren &&
				!options.error &&
				this.itemsRead &&
				this.items.length === 0)
		);
	}

	/** Whether every parent above it is open. */
	get visible() {
		for (let parent = this.parent; parent; parent = parent.parent) {
			if (!parent.expanded) return false;
		}
		return true;
	}

	get setsize() {
		return this.owner.items.length;
	}

	/** The label, else the text of the row: what typeahead matches. */
	get text() {
		if (this.#options.label !== undefined) return this.#options.label;
		const content = this.node?.querySelector(
			':scope > [data-slot="tree-row"] > [data-slot="tree-content"]'
		);
		return content?.textContent?.trim() ?? '';
	}

	attach = (node: HTMLElement) => untrack(() => this.tree.register(this, node));

	/**
	 * Takes the controls in the row content or the message out of the tab order until the row has
	 * focus.
	 */
	holdControls = (content: HTMLElement) => {
		if (this.isFocused) return;
		// Runs again when controls render into the row later.
		void this.controlsAdded;
		const held = [...content.querySelectorAll<HTMLElement>(focusableSelector)]
			.filter((control) => !tabindexSkips(control))
			.map((control) => [control, control.getAttribute('tabindex')] as const);
		for (const [control] of held) control.tabIndex = -1;
		return () => {
			for (const [control, tabindex] of held) {
				if (tabindex === null) control.removeAttribute('tabindex');
				else control.setAttribute('tabindex', tabindex);
			}
		};
	};
}

const [getTreeContext, setTree] = createContext<TreeState>();
const [getParentContext, setTreeParent, hasTreeParent] = createContext<TreeItemState>();

export { setTree, setTreeParent };

export function getTree(component: string): TreeState {
	try {
		return getTreeContext();
	} catch {
		throw new Error(`${component} must be inside Tree.Root`);
	}
}

/** The item the calling item is nested in, or null at the top. */
export function getTreeParent(): TreeItemState | null {
	return hasTreeParent() ? getParentContext() : null;
}
