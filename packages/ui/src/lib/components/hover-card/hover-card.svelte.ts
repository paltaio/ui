import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { tabbables } from '../../focus/tabbable.js';
import { listenDismiss, type CloseReason } from '../../overlay/dismiss.js';
import { getLayer, Layer } from '../../overlay/layer.js';
import { tabEdges } from '../../overlay/tab-edges.js';
import { onTriggerClick } from '../../overlay/trigger.js';

/**
 * Milliseconds from a mouse or pen entering the trigger to the card opening, so a pointer passing
 * over running text opens nothing.
 */
const openDelay = 250;

/**
 * Milliseconds from the pointer leaving the trigger and the card to the card closing: the time to
 * cross the gap between them, or to slip off the card and come back.
 */
const closeDelay = 150;

// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from DOM events, never reactively
const openCards = new Set<HoverCardState>();

/**
 * One hover card: a non-modal dialog next to its trigger, opened by a mouse or pen resting on the
 * trigger, by keyboard focus on it, or by a press. A press pins it open; otherwise the pointer
 * leaving the trigger and the card closes it, unless focus is in the card or keyboard focus is on
 * the trigger.
 */
export class HoverCardState {
	readonly contentId: string;
	/** The card and every layer open from inside it. */
	readonly layer: Layer;
	readonly #onOpenChange: (open: boolean) => void;

	open = $state(false);
	triggerNode: HTMLElement | null = $state(null);
	contentNode: HTMLElement | null = $state(null);

	/**
	 * Set by a press on the trigger that opens or keeps the card, and by a press in the card. The
	 * pointer leaving a pinned card closes nothing.
	 */
	#pinned = false;
	/** A mouse or pen is over the trigger. Only its change to true starts the open delay. */
	#overTrigger = false;
	#openTimer: ReturnType<typeof setTimeout> | undefined;
	#closeTimer: ReturnType<typeof setTimeout> | undefined;

	/** Call it during component init. */
	constructor(id: string, onOpenChange: (open: boolean) => void) {
		this.contentId = `${id}-content`;
		this.#onOpenChange = onOpenChange;
		this.layer = new Layer(getLayer(), () => this.open);
	}

	#setOpen(open: boolean) {
		if (this.open === open) return;
		this.open = open;
		this.#onOpenChange(open);
	}

	#clearTimers() {
		clearTimeout(this.#openTimer);
		clearTimeout(this.#closeTimer);
		this.#openTimer = undefined;
	}

	/** Opens the card and closes every other open card, except one this card is nested in. */
	show() {
		this.#clearTimers();
		const trigger = this.triggerNode;
		for (const card of [...openCards]) {
			if (card !== this && !(trigger && card.layer.contains(trigger))) card.hide();
		}
		this.#setOpen(true);
	}

	/**
	 * Closes the card. A press outside blurs focus inside the card, so it goes where the press puts
	 * it; focus moving out stays where it went; every other close moves focus inside the card to the
	 * trigger first.
	 */
	hide(reason: CloseReason = 'other') {
		this.#clearTimers();
		this.#pinned = false;
		if (!this.open) return;
		const active = document.activeElement;
		const focused = active instanceof HTMLElement && this.layer.contains(active) ? active : null;
		// Before the card turns inert, which would drop the focus inside it to the body. The card is
		// still open, so the trigger's focus opens nothing new.
		if (reason === 'other' && focused) this.triggerNode?.focus();
		else if (reason === 'outside') focused?.blur();
		this.#setOpen(false);
	}

	/** Clears the timers. The root calls it when it unmounts. */
	destroy() {
		this.#clearTimers();
	}

	/** Keyboard focus is on the trigger, or any focus is in the card or a layer nested in it. */
	#focusHeld() {
		const active = document.activeElement;
		if (!(active instanceof HTMLElement)) return false;
		if (active === this.triggerNode) return active.matches(':focus-visible');
		return this.layer.contains(active);
	}

	#closeLater() {
		clearTimeout(this.#closeTimer);
		if (!this.open || this.#pinned || this.#focusHeld()) return;
		this.#closeTimer = setTimeout(() => {
			if (!this.#pinned && !this.#focusHeld()) this.hide();
		}, closeDelay);
	}

	#enter(event: PointerEvent) {
		// Touch has no hover: a tap opens the card through its click.
		if (event.pointerType === 'touch') return;
		clearTimeout(this.#closeTimer);
		this.#overTrigger = true;
		if (this.open || this.#openTimer !== undefined) return;
		this.#openTimer = setTimeout(() => {
			this.#openTimer = undefined;
			this.show();
		}, openDelay);
	}

	/** A closed card opens pinned, an open one is pinned, and a pinned one closes. */
	#press() {
		if (!this.open) {
			this.show();
			this.#pinned = true;
		} else if (!this.#pinned) {
			clearTimeout(this.#closeTimer);
			this.#pinned = true;
		} else {
			this.hide();
		}
	}

	/** Listeners for the trigger. */
	attachTrigger = (node: HTMLElement) => {
		this.triggerNode = node;
		const off = [
			onTriggerClick(node, () => this.#press()),
			on(node, 'pointerenter', (event) => this.#enter(event)),
			// Covers a pointer that rests on the trigger when it mounts and fires no pointerenter.
			on(node, 'pointermove', (event) => {
				if (!this.#overTrigger) this.#enter(event);
			}),
			on(node, 'pointerleave', (event) => {
				if (event.pointerType === 'touch') return;
				this.#overTrigger = false;
				clearTimeout(this.#openTimer);
				this.#openTimer = undefined;
				const to = event.relatedTarget;
				if (to instanceof Node && this.layer.contains(to)) return;
				this.#closeLater();
			}),
			// Focus from Tab, or from a script after a key press, matches `:focus-visible`; focus from
			// a press does not, and the press decides.
			on(node, 'focus', () => {
				if (node.matches(':focus-visible')) this.show();
			}),
			// The card renders away from the trigger, so Tab goes into it from here.
			on(node, 'keydown', (event) => {
				if (event.key !== 'Tab' || event.shiftKey || event.defaultPrevented || !this.open) return;
				const first = this.contentNode && tabbables(this.contentNode)[0];
				if (!first) return;
				event.preventDefault();
				first.focus();
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.triggerNode === node) this.triggerNode = null;
		};
	};

	/** Listeners for the card. */
	attachContent = (node: HTMLElement) => {
		this.contentNode = node;
		const off = [
			this.layer.attach(node),
			tabEdges(
				node,
				() => this.triggerNode,
				() => this.open
			),
			on(node, 'pointerenter', (event) => {
				if (event.pointerType === 'touch') return;
				clearTimeout(this.#closeTimer);
			}),
			on(node, 'pointerleave', (event) => {
				if (event.pointerType === 'touch') return;
				const to = event.relatedTarget;
				if (to instanceof Node && (this.triggerNode?.contains(to) || this.layer.contains(to))) {
					return;
				}
				this.#closeLater();
			}),
			on(node, 'pointerdown', () => {
				this.#pinned = true;
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.contentNode === node) this.contentNode = null;
		};
	};

	/**
	 * Document listeners of an open card: a press or focus outside the trigger and the layer closes
	 * it, and so does Escape while no layer nested in it is open. The card counts as open for other
	 * cards until the returned function runs.
	 */
	listen() {
		openCards.add(this);
		const stop = listenDismiss({
			inside: (node) => this.triggerNode?.contains(node) || this.layer.contains(node),
			layer: this.layer,
			content: () => this.contentNode,
			onOutside: () => this.hide('outside'),
			onFocusOut: () => this.hide('focus'),
			onEscape: () => this.hide()
		});
		return () => {
			openCards.delete(this);
			stop();
		};
	}
}

const [getHoverCardContext, setHoverCardContext] = createContext<HoverCardState>();

export { setHoverCardContext as setHoverCard };

export function getHoverCard(component: string): HoverCardState {
	try {
		return getHoverCardContext();
	} catch {
		throw new Error(`${component} must be inside HoverCard.Root`);
	}
}
