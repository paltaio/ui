/*
 * The pointer grace area toward an open submenu adapted from bits-ui 2.19.5,
 * packages/bits-ui/src/lib/bits/menu/menu.svelte.ts (https://github.com/huntabyte/bits-ui).
 *
 * Copyright (c) 2024 Hunter Johnston <https://github.com/huntabyte>
 * Copyright (c) 2024 Pavel Stianko <https://github.com/pavelstianko>
 * Copyright (c) 2024 CokaKoala <https://github.com/adriangonz97>
 * Copyright (c) 2022 WorkOS, for the grace area
 *
 * MIT License. The full notices are in THIRD_PARTY_NOTICES.
 */
import { createContext } from 'svelte';
import { on } from 'svelte/events';
import type { Direction } from '../../config/context.js';
import { swallowClick, type Point } from '../../overlay/floating.svelte.js';
import { getLayer, Layer } from '../../overlay/layer.js';
import { isTouch, reveal, Typeahead } from '../../overlay/list.js';
import { onTriggerClick } from '../../overlay/trigger.js';

/**
 * Where focus goes once a menu opens: its first or last item, the menu itself, or nowhere, which
 * leaves it on a submenu's trigger.
 */
export type OpenFocus = 'first' | 'last' | 'content' | 'none';

/** What chose an item: Enter, Space, or a pointer, which includes a click from a key. */
export type SelectSource = 'enter' | 'space' | 'pointer';

/** How one item takes part in the menu around it. */
export interface ItemHandle {
	readonly disabled: boolean;
	/** Opens a submenu, so the arrow key toward the submenu chooses it. */
	readonly opensSub: boolean;
	select(source: SelectSource): void;
}

/**
 * `outside` is a press outside the menus: focus goes where the press puts it. `tab` moves focus to
 * the return element, and the browser moves it on from there. Every other close moves focus to the
 * return element, or for the top-level menu to the element its `finalFocus` returns.
 */
type CloseReason = 'outside' | 'tab' | 'other';

export interface MenuOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly dir: Direction;
	/** Where focus goes on a close that would focus the trigger. Nothing returned keeps the trigger. */
	finalFocus?(): HTMLElement | null | undefined;
}

const itemSelector = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

/** Milliseconds the pointer rests on a submenu trigger before its submenu opens. */
const subOpenDelay = 100;
/** Milliseconds the pointer can rest on its way to a submenu before the item under it takes over. */
const graceTimeout = 300;

function inRect({ x, y }: Point, rect: DOMRect) {
	return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/** Ray casting: whether the point is inside the polygon. */
function inPolygon({ x, y }: Point, polygon: Point[]) {
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const a = polygon[i];
		const b = polygon[j];
		if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
	}
	return inside;
}

function labelOf(item: Element) {
	const label = item.querySelector('[data-slot="dropdown-menu-item-label"]') ?? item;
	return (label.textContent ?? '').trim();
}

/** The top-level menus that are open. */
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from DOM events, never reactively
const openMenus = new Set<MenuState>();

/** One menu: the top-level menu of a `DropdownMenu.Root`, or a submenu. */
export class MenuState {
	readonly parent: MenuState | null;
	readonly contentId: string;
	readonly triggerId: string;
	readonly #options: MenuOptions | null;
	/** The content of this menu and of every layer open from inside it, submenus included. */
	readonly layer: Layer;

	triggerNode: HTMLElement | null = $state(null);
	contentNode: HTMLElement | null = $state(null);
	/** What the content is placed at in place of the trigger: an element, or a point in the viewport. */
	anchor: HTMLElement | Point | null = $state.raw(null);
	/** Where focus goes back to when the menu closes, in place of the trigger. */
	returnTo: HTMLElement | null = null;
	/**
	 * Of a `ContextMenu.Root`: its area. A secondary press on it leaves the open menu open, so the
	 * `contextmenu` that follows moves the menu.
	 */
	area: HTMLElement | null = null;
	/** The press outside that last closed this menu. */
	closedBy: PointerEvent | null = null;
	/** The open submenu of this menu. */
	child: MenuState | null = null;
	/** Of a submenu: the content of the parent menu it opened in, or `null` while closed. */
	#openedIn: HTMLElement | null = $state(null);
	#focus: OpenFocus = 'content';

	readonly #items = new WeakMap<HTMLElement, ItemHandle>();
	readonly #typeahead = new Typeahead();
	#transit: { polygon: Point[]; target: HTMLElement; last: Point; stop: () => void } | null = null;
	#transitTimer: ReturnType<typeof setTimeout> | undefined;

	/** Of the top-level menu: the element the current press started on, while the menu is open. */
	pressStart: Element | null = null;
	/** Removes the listeners that wait for the current press to end. */
	#offPress: (() => void) | null = null;

	/**
	 * Pass `options` for a top-level menu, and leave it out for a submenu. Call it during component
	 * init.
	 */
	constructor(id: string, parent: MenuState | null, options: MenuOptions | null) {
		this.parent = parent;
		this.contentId = `${id}-content`;
		this.triggerId = `${id}-trigger`;
		this.#options = options;
		this.layer = new Layer(getLayer(), () => this.open);
	}

	get top(): MenuState {
		return this.parent?.top ?? this;
	}

	get dir(): Direction {
		return this.top.#options?.dir ?? 'ltr';
	}

	/** A submenu is open while the parent menu content it opened in is open. */
	get open(): boolean {
		if (this.#options) return this.#options.open;
		const parent = this.parent;
		return !!parent?.open && this.#openedIn !== null && this.#openedIn === parent.contentNode;
	}

	/** Opens the menu. Focus moves once its content is in the DOM, or at once if it is already. */
	show(focus: OpenFocus) {
		const wasOpen = this.open;
		this.#focus = focus;
		const parent = this.parent;
		if (parent) {
			if (parent.child && parent.child !== this) parent.child.#close();
			parent.child = this;
			this.#openedIn = parent.contentNode;
		} else {
			this.#options?.setOpen(true);
		}
		if (wasOpen) this.focusOnOpen();
	}

	/** Closes the menu and its submenus, then moves focus out of them when they had it. */
	hide(reason: CloseReason = 'other') {
		if (!this.open) return;
		const active = document.activeElement;
		const hadFocus = active === null || active === document.body || this.layer.contains(active);
		this.#close();
		if (!hadFocus) return;
		const back = reason === 'tab' ? this.returnElement() : null;
		if (back) back.focus();
		else if (reason === 'other') this.returnFocus();
		else if (active instanceof HTMLElement) active.blur();
	}

	/** The element focus goes back to: `returnTo` while it is in the document, else the trigger. */
	returnElement(): HTMLElement | null {
		if (this.returnTo && !this.returnTo.isConnected) this.returnTo = null;
		return this.returnTo ?? this.triggerNode;
	}

	/** The element `finalFocus` returns, for the top-level menu, or else the return element. */
	focusTarget(): HTMLElement | null {
		return this.#options?.finalFocus?.() ?? this.returnElement();
	}

	/** Focuses the element `focusTarget()` returns. */
	returnFocus() {
		this.focusTarget()?.focus();
	}

	#close() {
		if (this.child) this.child.#close();
		this.child = null;
		this.#stopTransit();
		this.#typeahead.clear();
		const parent = this.parent;
		if (parent) {
			if (parent.child === this) parent.child = null;
			this.#openedIn = null;
		} else {
			this.#options?.setOpen(false);
		}
	}

	/** The items that take focus, in order. */
	#enabled(): HTMLElement[] {
		const node = this.contentNode;
		if (!node) return [];
		return [...node.querySelectorAll<HTMLElement>(itemSelector)].filter(
			(item) => this.#items.get(item)?.disabled === false
		);
	}

	focusItem(item: HTMLElement) {
		item.focus({ preventScroll: true });
		if (this.contentNode) reveal(this.contentNode, item);
	}

	/** Moves focus as `show` asked, once. The content calls it when it is open in the DOM. */
	focusOnOpen() {
		const node = this.contentNode;
		if (!node) return;
		const focus = this.#focus;
		this.#focus = 'content';
		if (focus === 'none') return;
		const items = this.#enabled();
		const item = focus === 'first' ? items[0] : focus === 'last' ? items.at(-1) : undefined;
		if (item) this.focusItem(item);
		else node.focus({ preventScroll: true });
	}

	#keydown(event: KeyboardEvent) {
		const node = this.contentNode;
		if (!node || !this.open || event.defaultPrevented) return;
		const target = event.target instanceof Element ? event.target.closest(itemSelector) : null;
		const item = target instanceof HTMLElement && node.contains(target) ? target : null;
		const handle = item ? this.#items.get(item) : undefined;
		const items = this.#enabled();
		const index = item ? items.indexOf(item) : -1;
		const rtl = this.dir === 'rtl';
		const move = (to: HTMLElement | undefined) => {
			event.preventDefault();
			if (to) this.focusItem(to);
		};

		switch (event.key) {
			case 'Tab':
				// The browser moves focus on from the return element, which has it now. With none, Tab is
				// prevented and focus leaves the menu for the page body.
				if (!this.top.returnElement()) event.preventDefault();
				this.top.hide('tab');
				return;
			case 'Escape':
				// Prevented, so a dialog around the menu stays open.
				event.preventDefault();
				event.stopPropagation();
				this.hide();
				return;
			case 'ArrowDown':
				move(items[(index + 1) % items.length]);
				return;
			case 'ArrowUp':
				move(items[index <= 0 ? items.length - 1 : index - 1]);
				return;
			case 'Home':
			case 'PageUp':
				move(items[0]);
				return;
			case 'End':
			case 'PageDown':
				move(items.at(-1));
				return;
			case rtl ? 'ArrowLeft' : 'ArrowRight':
				if (handle?.opensSub && !handle.disabled) {
					event.preventDefault();
					handle.select('enter');
				}
				return;
			case rtl ? 'ArrowRight' : 'ArrowLeft':
				if (this.parent) {
					event.preventDefault();
					this.hide();
				}
				return;
		}

		if (event.key === 'Enter' || (event.key === ' ' && !this.#typeahead.typing)) {
			event.preventDefault();
			if (!item || !handle || handle.disabled) return;
			// A link follows its href.
			if (item instanceof HTMLAnchorElement) item.click();
			else handle.select(event.key === 'Enter' ? 'enter' : 'space');
			return;
		}

		if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
			event.preventDefault();
			this.#typeahead.type(event.key);
			const match = this.#typeahead.match(items, index, labelOf);
			if (match) this.focusItem(match);
		}
	}

	/** Listeners for the content element, attached while it is in the DOM. */
	attachContent = (node: HTMLElement) => {
		this.contentNode = node;
		const off = [
			this.layer.attach(node),
			on(node, 'keydown', (event) => this.#keydown(event)),
			// Focus on another item of this menu closes the submenu open from it.
			on(node, 'focusin', (event) => {
				const child = this.child;
				const target = event.target;
				if (!child || !(target instanceof HTMLElement) || target === child.triggerNode) return;
				if (target.matches(itemSelector)) child.#close();
			}),
			// The browser's menu does not open over a context menu.
			on(node, 'contextmenu', (event) => {
				if (this.top.area) event.preventDefault();
			})
		];
		return () => {
			for (const stop of off) stop();
			this.#stopTransit();
			this.#typeahead.clear();
			if (this.contentNode === node) this.contentNode = null;
		};
	};

	/** Listeners for an item element of this menu, attached for its lifetime. */
	attachItem(node: HTMLElement, handle: ItemHandle) {
		this.#items.set(node, handle);
		const off = [
			// The pointer over an item focuses it, except on its way to an open submenu.
			on(node, 'pointermove', (event) => {
				if (isTouch(event) || this.#transit || !this.open) return;
				const target = handle.disabled ? this.contentNode : node;
				if (target && document.activeElement !== target) target.focus({ preventScroll: true });
			}),
			on(node, 'pointerleave', (event) => {
				if (isTouch(event) || this.#transit || this.child?.triggerNode === node) return;
				if (document.activeElement === node) this.contentNode?.focus({ preventScroll: true });
			}),
			// A press that started elsewhere, such as on the trigger, chooses the item it ends on. A
			// secondary press chooses only when it started outside the menus, such as on a context area.
			on(node, 'pointerup', (event) => {
				const top = this.top;
				const start = top.pressStart;
				if (!start || node.contains(start) || !this.open) return;
				if (event.button !== 0 && (event.button !== 2 || top.layer.contains(start))) return;
				if (!handle.disabled) node.click();
			}),
			on(node, 'click', () => {
				if (this.open && !handle.disabled) handle.select('pointer');
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.#items.get(node) === handle) this.#items.delete(node);
		};
	}

	/**
	 * Listeners for a submenu trigger, which is also an item of this submenu's parent: the pointer
	 * resting on it opens the submenu, and leaving it toward the submenu starts the grace area.
	 */
	attachSubTrigger(node: HTMLElement, handle: ItemHandle) {
		const parent = this.parent;
		if (!parent) return;
		this.triggerNode = node;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const off = [
			parent.attachItem(node, handle),
			on(node, 'pointermove', (event) => {
				if (isTouch(event) || parent.#transit || handle.disabled || this.open || timer) return;
				timer = setTimeout(() => {
					timer = undefined;
					if (!parent.#transit && parent.open) this.show('none');
				}, subOpenDelay);
			}),
			on(node, 'pointerleave', (event) => {
				clearTimeout(timer);
				timer = undefined;
				if (!isTouch(event) && this.open) parent.#startTransit(event, this);
			})
		];
		return () => {
			clearTimeout(timer);
			for (const stop of off) stop();
			if (this.triggerNode === node) this.triggerNode = null;
		};
	}

	/**
	 * Keeps the submenu open while the pointer moves from its trigger toward it: the area spans from
	 * where the pointer left the trigger to the far side of the submenu. While the pointer is in it,
	 * items it crosses do not take focus. Leaving the area, or resting for `graceTimeout`, ends it,
	 * and the item under the pointer takes focus, which closes the submenu.
	 */
	#startTransit(event: PointerEvent, sub: MenuState) {
		const content = sub.contentNode;
		if (!content) return;
		this.#stopTransit();
		const rect = content.getBoundingClientRect();
		const right = rect.left >= event.clientX;
		const near = right ? rect.left : rect.right;
		const far = right ? rect.right : rect.left;
		const exit = { x: event.clientX + (right ? -5 : 5), y: event.clientY };
		const polygon = [
			exit,
			{ x: near, y: rect.top },
			{ x: far, y: rect.top },
			{ x: far, y: rect.bottom },
			{ x: near, y: rect.bottom }
		];
		const stop = on(
			document,
			'pointermove',
			(move) => {
				const transit = this.#transit;
				if (!transit || isTouch(move)) return;
				const point = { x: move.clientX, y: move.clientY };
				transit.last = point;
				if (inRect(point, transit.target.getBoundingClientRect())) this.#stopTransit();
				else if (inPolygon(point, transit.polygon)) this.#restartTransitTimer();
				else this.#stopTransit();
			},
			{ capture: true }
		);
		this.#transit = {
			polygon,
			target: content,
			last: { x: event.clientX, y: event.clientY },
			stop
		};
		this.#restartTransitTimer();
	}

	#restartTransitTimer() {
		clearTimeout(this.#transitTimer);
		this.#transitTimer = setTimeout(() => {
			const last = this.#transit?.last;
			this.#stopTransit();
			if (!last) return;
			const item = document.elementFromPoint(last.x, last.y)?.closest(itemSelector);
			if (item instanceof HTMLElement && this.contentNode?.contains(item)) {
				if (this.#items.get(item)?.disabled === false) item.focus({ preventScroll: true });
			}
		}, graceTimeout);
	}

	#stopTransit() {
		clearTimeout(this.#transitTimer);
		this.#transit?.stop();
		this.#transit = null;
	}

	/**
	 * Listeners for the trigger of a top-level menu. A mouse or pen press opens the menu, so a drag
	 * from the trigger can end on an item; a tap opens it on its click. A click from a key, which
	 * Enter and Space give a button, opens it with its first item focused.
	 */
	attachTrigger(node: HTMLElement) {
		this.triggerNode = node;
		let touched = false;
		// A disabled trigger, or a busy one such as a loading `Button`, opens nothing.
		const inactive = () => node.matches(':disabled, [aria-disabled="true"], [aria-busy="true"]');
		const off = [
			on(node, 'pointerdown', (event) => {
				touched = isTouch(event);
				if (touched || event.button !== 0 || event.ctrlKey || inactive()) return;
				if (this.open) {
					// The press would focus the trigger after `finalFocus` took focus, in some engines.
					if (this.#options?.finalFocus?.()) event.preventDefault();
					this.hide();
					return;
				}
				// Focus stays where it is until the menu takes it, and no text is selected by the drag.
				event.preventDefault();
				this.pressFrom(node);
				this.show('content');
			}),
			on(node, 'keydown', (event) => {
				if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || inactive()) return;
				event.preventDefault();
				this.show(event.key === 'ArrowDown' ? 'first' : 'last');
			}),
			onTriggerClick(node, (event) => {
				if (inactive()) return;
				const fromKey = event instanceof MouseEvent && event.detail === 0;
				if (!fromKey && !touched) return;
				if (this.open) this.hide();
				else this.show(fromKey ? 'first' : 'content');
			})
		];
		return () => {
			for (const stop of off) stop();
			this.#endPress();
			if (this.triggerNode === node) this.triggerNode = null;
		};
	}

	/** Remembers the element a press started on until the press ends, wherever it ends. */
	pressFrom(start: Element | null) {
		this.pressStart = start;
		if (this.#offPress) return;
		// After the listeners of the element the press ended on.
		const end = () => this.#endPress();
		const off = [
			on(window, 'pointerup', end, { once: true }),
			on(window, 'pointercancel', end, { once: true })
		];
		this.#offPress = () => {
			for (const stop of off) stop();
		};
	}

	#endPress() {
		this.#offPress?.();
		this.#offPress = null;
		this.pressStart = null;
	}

	/**
	 * Document listeners of an open top-level menu: a press outside the trigger and the layer closes
	 * the menus, and a press inside is remembered until it ends. A secondary press whose innermost
	 * context area is this menu's area leaves the menu open.
	 */
	listen() {
		openMenus.add(this);
		const off = [
			on(
				document,
				'pointerdown',
				(event) => {
					const target = event.target;
					if (!(target instanceof Node) || this.triggerNode?.contains(target)) return;
					if (this.layer.contains(target)) {
						this.pressFrom(target instanceof Element ? target : null);
						return;
					}
					if (
						this.area &&
						isSecondaryPress(event) &&
						target instanceof Element &&
						target.closest('[data-slot="context-menu-trigger"]') === this.area
					) {
						return;
					}
					this.closedBy = event;
					this.hide('outside');
					// A press on the backdrop of the dialog the menu is in closes only the menu.
					if (target instanceof HTMLDialogElement && target.contains(this.contentNode)) {
						swallowClick();
					}
				},
				{ capture: true }
			)
		];
		return () => {
			openMenus.delete(this);
			for (const stop of off) stop();
			this.#endPress();
		};
	}

	/** Closes every other open top-level menu, as a press outside them would. */
	closeOthers() {
		for (const menu of [...openMenus]) if (menu !== this) menu.hide('outside');
	}
}

/**
 * Where focus goes once the open menu that holds `element` closes, or `element` itself when no open
 * menu holds it.
 */
export function focusAfterMenus(element: Element | null): Element | null {
	if (!element) return null;
	for (const menu of openMenus) {
		if (menu.layer.contains(element)) return menu.focusTarget();
	}
	return element;
}

/** A press with the secondary button, or with the primary one and Control. */
export function isSecondaryButton(event: PointerEvent) {
	return event.button === 2 || (event.button === 0 && event.ctrlKey);
}

/** A mouse or pen press with the secondary button, or with the primary one and Control. */
function isSecondaryPress(event: PointerEvent) {
	if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return false;
	return isSecondaryButton(event);
}

const [getMenuContext, setMenuContext] = createContext<MenuState>();

export { setMenuContext as setMenu };

/** The nearest menu: the submenu of a `DropdownMenu.Sub`, or the top-level menu. */
export function getMenu(component: string): MenuState {
	try {
		return getMenuContext();
	} catch {
		throw new Error(`${component} must be inside DropdownMenu.Root or ContextMenu.Root`);
	}
}

/** The label of a `DropdownMenu.Group` or `DropdownMenu.RadioGroup`. */
export class MenuGroupState {
	labelId: string | undefined = $state();
}

/** The value a `DropdownMenu.RadioGroup` shares with its items. */
export interface RadioGroupState {
	readonly group: MenuGroupState;
	value: string;
}

const [getGroupContext, setGroupContext, hasGroupContext] = createContext<MenuGroupState>();
const [getRadioContext, setRadioContext] = createContext<RadioGroupState>();

export { setGroupContext as setMenuGroup, setRadioContext as setRadioGroup };

export function getMenuGroup(): MenuGroupState | undefined {
	return hasGroupContext() ? getGroupContext() : undefined;
}

export function getRadioGroup(component: string): RadioGroupState {
	try {
		return getRadioContext();
	} catch {
		throw new Error(`${component} must be inside DropdownMenu.RadioGroup`);
	}
}
