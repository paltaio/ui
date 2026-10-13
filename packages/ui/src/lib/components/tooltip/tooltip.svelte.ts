/*
 * Pointer, focus and skip-delay behavior adapted from bits-ui 2.19.5,
 * packages/bits-ui/src/lib/bits/tooltip/tooltip.svelte.ts
 * (https://github.com/huntabyte/bits-ui).
 *
 * Copyright (c) 2024 Hunter Johnston <https://github.com/huntabyte>
 * Copyright (c) 2024 Pavel Stianko <https://github.com/pavelstianko>
 * Copyright (c) 2024 CokaKoala <https://github.com/adriangonz97>
 *
 * MIT License. The full notice is in THIRD_PARTY_NOTICES.
 */
import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { getLayer, Layer } from '../../overlay/layer.js';

export interface TooltipDelays {
	/** Milliseconds from the pointer entering a trigger to the tooltip opening. */
	readonly delayDuration: number;
	/**
	 * Milliseconds after a tooltip closes during which the next one opens without the delay.
	 * `0` turns this off.
	 */
	readonly skipDelayDuration: number;
}

export const defaultDelays: TooltipDelays = { delayDuration: 500, skipDelayDuration: 300 };

/**
 * After the pointer leaves the trigger, the tooltip stays open this long so the pointer can
 * cross the gap onto the content.
 */
const closeGrace = 100;

/** Keeps one tooltip open at a time and skips the delay while moving between triggers. */
export class TooltipProviderState {
	readonly #delays: TooltipDelays;
	#open: TooltipRootState | null = null;
	#skipping = false;
	#timer: ReturnType<typeof setTimeout> | undefined;

	constructor(delays: TooltipDelays) {
		this.#delays = delays;
	}

	get delayDuration() {
		return this.#delays.delayDuration;
	}

	get skipsDelay() {
		return this.#skipping;
	}

	opened(tooltip: TooltipRootState) {
		if (this.#open && this.#open !== tooltip) this.#open.close();
		clearTimeout(this.#timer);
		this.#skipping = true;
		this.#open = tooltip;
	}

	closed(tooltip: TooltipRootState) {
		if (this.#open !== tooltip) return;
		this.#open = null;
		clearTimeout(this.#timer);
		if (this.#delays.skipDelayDuration > 0) {
			this.#timer = setTimeout(() => (this.#skipping = false), this.#delays.skipDelayDuration);
		} else {
			this.#skipping = false;
		}
	}
}

/** Shared by every tooltip outside a `Tooltip.Provider`. */
const fallbackProvider = new TooltipProviderState(defaultDelays);

const [getProviderContext, setProviderContext, hasProviderContext] =
	createContext<TooltipProviderState>();

export { setProviderContext as setTooltipProvider };

export function getTooltipProvider(): TooltipProviderState {
	return hasProviderContext() ? getProviderContext() : fallbackProvider;
}

export interface TooltipRootOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly delayDuration: number | undefined;
	readonly disabled: boolean;
}

export class TooltipRootState {
	readonly provider: TooltipProviderState;
	readonly contentId: string;
	readonly #options: TooltipRootOptions;
	/**
	 * The content, its own layer nested in the layer the trigger is in, if any. While the tooltip is
	 * open it is the innermost layer, so Escape closes it before the popover or menu around it.
	 */
	readonly layer: Layer;

	triggerNode: HTMLElement | null = $state(null);
	/** False when the content text repeats the trigger's accessible name. */
	describesTrigger = $state(true);

	#openTimer: ReturnType<typeof setTimeout> | undefined;
	#closeTimer: ReturnType<typeof setTimeout> | undefined;
	#pointerDown = false;
	#pointerOpened = false;
	/** Focus came without a pointer press, and the next key released on the trigger opens it. */
	#keyOpens = false;

	/** Call it during component init. */
	constructor(options: TooltipRootOptions, provider: TooltipProviderState, contentId: string) {
		this.#options = options;
		this.provider = provider;
		this.contentId = contentId;
		this.layer = new Layer(getLayer(), () => this.open);
	}

	get open() {
		return this.#options.open;
	}

	get #delay() {
		return this.#options.delayDuration ?? this.provider.delayDuration;
	}

	#clearTimers() {
		clearTimeout(this.#openTimer);
		clearTimeout(this.#closeTimer);
	}

	show() {
		this.#clearTimers();
		if (this.#options.disabled) return;
		this.#options.setOpen(true);
	}

	close() {
		this.#clearTimers();
		this.#options.setOpen(false);
	}

	destroy() {
		this.#clearTimers();
		this.provider.closed(this);
	}

	#showAfterDelay() {
		this.#clearTimers();
		if (this.open || this.#options.disabled) return;
		if (this.provider.skipsDelay || this.#delay <= 0) {
			this.show();
		} else {
			this.#openTimer = setTimeout(() => this.show(), this.#delay);
		}
	}

	#closeAfterGrace() {
		this.#clearTimers();
		if (this.open) this.#closeTimer = setTimeout(() => this.close(), closeGrace);
	}

	#enter(event: PointerEvent) {
		// Touch has no hover: a tap focuses and activates the trigger without a tooltip.
		if (event.pointerType === 'touch') return;
		this.#pointerOpened = true;
		this.#showAfterDelay();
	}

	/** Listeners for the trigger element, attached for its lifetime. */
	attachTrigger = (node: HTMLElement) => {
		this.triggerNode = node;
		const off = [
			on(node, 'pointerenter', (event) => this.#enter(event)),
			// Covers a pointer that rests on the trigger when it mounts and fires no pointerenter.
			on(node, 'pointermove', (event) => {
				if (!this.#pointerOpened) this.#enter(event);
			}),
			on(node, 'pointerleave', (event) => {
				this.#pointerOpened = false;
				clearTimeout(this.#openTimer);
				const content = document.getElementById(this.contentId);
				if (event.relatedTarget instanceof Node && content?.contains(event.relatedTarget)) return;
				this.#closeAfterGrace();
			}),
			on(node, 'pointerdown', () => {
				this.#pointerDown = true;
				this.#keyOpens = false;
				this.close();
				on(document, 'pointerup', () => (this.#pointerDown = false), { once: true });
			}),
			// Focus opens the tooltip on the next key released on the trigger, such as the Tab that
			// moved it there. Focus moved by a script, as a dialog opened by a click does, shows no
			// tooltip until a key is released on the trigger; browsers can show such focus as
			// `:focus-visible` all the same.
			on(node, 'focus', () => (this.#keyOpens = !this.#pointerDown)),
			on(node, 'keyup', () => {
				if (!this.#keyOpens) return;
				this.#keyOpens = false;
				this.show();
			}),
			on(node, 'blur', () => {
				this.#keyOpens = false;
				this.close();
			}),
			on(node, 'click', () => {
				this.#keyOpens = false;
				this.close();
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.triggerNode === node) this.triggerNode = null;
		};
	};

	/** Keeps the tooltip open while the pointer is over it, so its text can be read and selected. */
	attachContent = (node: HTMLElement) => {
		const off = [
			on(node, 'pointerenter', () => clearTimeout(this.#closeTimer)),
			on(node, 'pointerleave', (event) => {
				const trigger = this.triggerNode;
				if (event.relatedTarget instanceof Node && trigger?.contains(event.relatedTarget)) return;
				this.#closeAfterGrace();
			})
		];
		return () => {
			for (const stop of off) stop();
		};
	};
}

const [getRootContext, setRootContext] = createContext<TooltipRootState>();

export { setRootContext as setTooltipRoot };

export function getTooltipRoot(component: string): TooltipRootState {
	try {
		return getRootContext();
	} catch {
		throw new Error(`${component} must be inside Tooltip.Root`);
	}
}

const collapse = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

/**
 * The accessible name of a trigger from `aria-labelledby`, `aria-label`, or its text, which
 * covers the triggers a tooltip sits on. Hidden and `aria-hidden` text is not excluded.
 */
export function triggerName(node: HTMLElement): string {
	const labelledBy = node.getAttribute('aria-labelledby');
	if (labelledBy) {
		return collapse(
			labelledBy
				.split(/\s+/)
				.map((id) => document.getElementById(id)?.textContent)
				.join(' ')
		);
	}
	return collapse(node.getAttribute('aria-label') ?? node.textContent);
}

export function repeatsName(content: HTMLElement, trigger: HTMLElement): boolean {
	const text = collapse(content.textContent);
	return text !== '' && text.toLowerCase() === triggerName(trigger).toLowerCase();
}
