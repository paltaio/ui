import { createContext } from 'svelte';
import { on } from 'svelte/events';
import type { Direction } from '../../config/context.js';
import { listenDismiss, type CloseReason } from '../../overlay/dismiss.js';
import { getLayer, Layer } from '../../overlay/layer.js';
import { tabEdges } from '../../overlay/tab-edges.js';
import { tabbables } from '../../focus/tabbable.js';
import { onTriggerClick } from '../../overlay/trigger.js';
import { takesText } from '../../keys/shortcut.js';

export interface PopoverOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly dir: Direction;
}

/**
 * One popover: a non-modal dialog next to its trigger. Focus moves into the content when it opens,
 * and the popover closes once focus or a press lands outside the trigger and its layer.
 */
export class PopoverState {
	readonly contentId: string;
	readonly titleId: string;
	readonly descriptionId: string;
	readonly #options: PopoverOptions;
	/** The content and every layer open from inside it. */
	readonly layer: Layer;

	triggerNode: HTMLElement | null = $state(null);
	contentNode: HTMLElement | null = $state(null);
	titleMounted = $state(false);
	descriptionMounted = $state(false);
	/** The last input on the trigger or the content since focus last moved in on open. */
	#input: 'pointer' | 'key' | null = null;

	/** Call it during component init. */
	constructor(id: string, options: PopoverOptions) {
		this.contentId = `${id}-content`;
		this.titleId = `${id}-title`;
		this.descriptionId = `${id}-description`;
		this.#options = options;
		this.layer = new Layer(getLayer(), () => this.open);
	}

	get open() {
		return this.#options.open;
	}

	get dir() {
		return this.#options.dir;
	}

	show() {
		this.#options.setOpen(true);
	}

	/**
	 * Closes the popover. A press outside blurs focus inside it, so it goes where the press puts it;
	 * focus moving out stays where it went; every other close moves focus to the trigger.
	 */
	hide(reason: CloseReason = 'other') {
		if (!this.open) return;
		const active = document.activeElement;
		const focused = active instanceof HTMLElement && this.layer.contains(active) ? active : null;
		this.#options.setOpen(false);
		if (reason === 'other') this.triggerNode?.focus();
		else if (reason === 'outside') focused?.blur();
	}

	#inside(node: Node) {
		return this.triggerNode?.contains(node) || this.layer.contains(node);
	}

	/**
	 * Moves focus into the open content: to the first element with `autofocus`, else the first one
	 * Tab reaches, else the content itself. The content calls it once it is open in the DOM. A text
	 * field gets the browser's own focus ring; any other target gets none after a pointer press and
	 * one after a key.
	 */
	focusOnOpen() {
		const node = this.contentNode;
		if (!node) return;
		const target = node.querySelector<HTMLElement>('[autofocus]') ?? tabbables(node)[0] ?? node;
		const input = this.#input;
		this.#input = null;
		target.focus(
			input === null || takesText(target)
				? { preventScroll: true }
				: { preventScroll: true, focusVisible: input === 'key' }
		);
	}

	/** Records whether the last input on `node` was a pointer press or a key. */
	#trackInput(node: HTMLElement) {
		const off = [
			on(node, 'pointerdown', () => (this.#input = 'pointer')),
			on(node, 'keydown', () => (this.#input = 'key'))
		];
		return () => {
			for (const stop of off) stop();
		};
	}

	/** Listeners for the trigger. */
	attachTrigger = (node: HTMLElement) => {
		this.triggerNode = node;
		const stop = onTriggerClick(node, () => {
			if (this.open) this.hide();
			else this.show();
		});
		const stopInput = this.#trackInput(node);
		return () => {
			stop();
			stopInput();
			if (this.triggerNode === node) this.triggerNode = null;
		};
	};

	/**
	 * Listeners for the content. The content renders away from the trigger, so Tab past its last
	 * element moves on from the trigger, and Shift+Tab past its first goes back to the trigger.
	 */
	attachContent = (node: HTMLElement) => {
		this.contentNode = node;
		const off = [
			this.layer.attach(node),
			tabEdges(
				node,
				() => this.triggerNode,
				() => this.open
			),
			this.#trackInput(node)
		];
		return () => {
			for (const stop of off) stop();
			if (this.contentNode === node) this.contentNode = null;
		};
	};

	/** Listeners for a close button. */
	attachClose = (node: HTMLElement) => onTriggerClick(node, () => this.hide());

	/**
	 * Document listeners of an open popover: a press or focus outside the trigger and the layer
	 * closes it, and so does Escape while no layer nested in it is open.
	 */
	listen() {
		return listenDismiss({
			inside: (node) => this.#inside(node),
			layer: this.layer,
			content: () => this.contentNode,
			onOutside: () => this.hide('outside'),
			onFocusOut: () => this.hide('focus'),
			onEscape: () => this.hide()
		});
	}
}

const [getPopoverContext, setPopoverContext] = createContext<PopoverState>();

export { setPopoverContext as setPopover };

export function getPopover(component: string): PopoverState {
	try {
		return getPopoverContext();
	} catch {
		throw new Error(`${component} must be inside Popover.Root`);
	}
}
