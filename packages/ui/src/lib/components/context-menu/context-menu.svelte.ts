import { on } from 'svelte/events';
import type { Point } from '../../overlay/floating.svelte.js';
import type { Layer } from '../../overlay/layer.js';
import {
	focusAfterMenus,
	isSecondaryButton,
	type MenuState
} from '../dropdown-menu/dropdown-menu.svelte.js';

/** Milliseconds a touch or pen press holds still before the menu opens. */
const longPress = 700;
/** Pixels a held press can move and still open the menu. */
const slop = 8;

/** Touch and pen presses an inner area holds, so the areas around it start no long press. */
const held = new WeakSet<PointerEvent>();

/** A pointer press that a `contextmenu` can follow: secondary, Control and primary, touch, or pen. */
function isContextPress(event: PointerEvent) {
	return event.pointerType === 'touch' || event.pointerType === 'pen' || isSecondaryButton(event);
}

const textTypes = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);

/** A `contextmenu` on a text field keeps the browser's menu: cut, copy, paste, and spelling. */
function isEditable(target: EventTarget | null) {
	if (target instanceof HTMLInputElement) return textTypes.has(target.type);
	return (
		target instanceof HTMLTextAreaElement ||
		(target instanceof HTMLElement && target.isContentEditable)
	);
}

/**
 * Stops wheel and touch scrolling outside the layer, inner scroll containers included, until the
 * returned function is called. A Control wheel and a pinch still zoom.
 */
export function blockScroll(layer: Layer): () => void {
	const outside = (event: Event) => !(event.target instanceof Node && layer.contains(event.target));
	const off = [
		on(
			document,
			'wheel',
			(event) => {
				if (!event.ctrlKey && outside(event)) event.preventDefault();
			},
			{ passive: false }
		),
		on(
			document,
			'touchmove',
			(event) => {
				if (event.touches.length < 2 && outside(event)) event.preventDefault();
			},
			{ passive: false }
		)
	];
	return () => {
		for (const stop of off) stop();
	};
}

/** The listeners of one `ContextMenu.Trigger` area, and the state it shows. */
export class ContextArea {
	/** A touch or pen press is held on the area. */
	touchPress = $state(false);

	readonly #menu: MenuState;
	readonly #disabled: () => boolean;
	/**
	 * The pending context press: the element that had focus when it went down, and whether the same
	 * press closed this menu, as the tap of a long press does.
	 */
	#pending: { focus: Element | null; reopens: boolean } | null = null;
	#hold: { id: number; at: Point; focus: Element | null; reopens: boolean } | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;
	/** Stops the click that ends a long press, until the menu closes. */
	#offStopper: (() => void) | null = null;

	constructor(menu: MenuState, disabled: () => boolean) {
		this.#menu = menu;
		this.#disabled = disabled;
	}

	/**
	 * Opens the menu at the point, or under the element, and closes any other open menu. Opened from
	 * closed, its return element is the one that had focus before the press or key, or where focus
	 * goes when the other menu that had it closes, or none when the page body had it; a press that
	 * closed the menu and opens it again keeps the one before. Moved while open, it keeps its return
	 * element.
	 */
	#open(at: Point | HTMLElement, focus: Element | null, reopens = false) {
		const menu = this.#menu;
		if (!menu.open && !reopens) {
			const back = focusAfterMenus(focus);
			menu.returnTo = back instanceof HTMLElement && back !== document.body ? back : null;
		}
		menu.closeOthers();
		menu.anchor = at;
		menu.show(at instanceof HTMLElement ? 'first' : 'content');
	}

	/** Ends the long press, if one is held. */
	cancel() {
		clearTimeout(this.#timer);
		this.#timer = undefined;
		this.#hold = null;
	}

	/** Lets clicks in the area through again. */
	disarm() {
		this.#offStopper?.();
		this.#offStopper = null;
	}

	attach = (node: HTMLElement) => {
		const menu = this.#menu;
		menu.area = node;

		const lift = (event: PointerEvent) => {
			if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
			if (this.#hold?.id === event.pointerId) this.cancel();
			this.#pending = null;
			this.touchPress = false;
		};

		const off = [
			on(node, 'pointerdown', (event) => {
				this.#pending = null;
				this.cancel();
				if (this.#disabled() || !isContextPress(event)) return;
				// Read before the press moves focus.
				const focus = document.activeElement;
				const reopens = menu.closedBy === event;
				this.#pending = { focus, reopens };
				if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
				this.touchPress = true;
				if (held.has(event)) return;
				held.add(event);
				const at = { x: event.clientX, y: event.clientY };
				const hold = { id: event.pointerId, at, focus, reopens };
				this.#hold = hold;
				this.#timer = setTimeout(() => {
					this.#timer = undefined;
					this.#hold = null;
					this.#open(hold.at, hold.focus, hold.reopens);
					this.disarm();
					this.#offStopper = on(
						node,
						'click',
						(click) => {
							click.preventDefault();
							click.stopPropagation();
							this.disarm();
						},
						{ capture: true }
					);
				}, longPress);
			}),
			on(node, 'pointermove', (event) => {
				const hold = this.#hold;
				if (!hold || hold.id !== event.pointerId) return;
				if (Math.hypot(event.clientX - hold.at.x, event.clientY - hold.at.y) > slop) this.cancel();
			}),
			on(node, 'pointerup', lift),
			on(node, 'pointercancel', lift),
			on(node, 'keydown', () => {
				this.#pending = null;
			}),
			on(node, 'contextmenu', (event) => {
				const pending = this.#pending;
				this.#pending = null;
				// Taken by an area inside this one, or left to the browser.
				if (event.defaultPrevented || this.#disabled() || isEditable(event.target)) return;
				event.preventDefault();
				this.cancel();
				if (pending) {
					// Where the engine fires it on the press, releasing the press on an item chooses it.
					menu.pressFrom(node);
					this.#open({ x: event.clientX, y: event.clientY }, pending.focus, pending.reopens);
				} else {
					const target = event.target instanceof HTMLElement ? event.target : node;
					this.#open(target, document.activeElement);
				}
			})
		];

		return () => {
			for (const stop of off) stop();
			this.cancel();
			this.disarm();
			this.touchPress = false;
			if (menu.area === node) menu.area = null;
		};
	};
}
