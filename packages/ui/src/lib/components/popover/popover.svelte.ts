import { createContext } from 'svelte';
import { on } from 'svelte/events';
import type { Direction } from '../../config/context.js';
import { isComposing } from '../../keys/composition.js';
import { swallowClick } from '../../overlay/floating.svelte.js';
import { getLayer, Layer } from '../../overlay/layer.js';
import { onTriggerClick } from '../../overlay/trigger.js';

export interface PopoverOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly dir: Direction;
}

/**
 * `outside` is a press outside: focus goes where the press puts it. `focus` is focus moving out,
 * which stays where it went. Every other close moves focus to the trigger.
 */
type CloseReason = 'outside' | 'focus' | 'other';

const tabbableSelector =
	'a[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

const isRadio = (element: Element): element is HTMLInputElement =>
	element instanceof HTMLInputElement && element.type === 'radio' && element.name !== '';

/**
 * The elements in the node that Tab moves through, in document order. A radio group is one stop,
 * so an unchecked radio is left out when a radio with its name is checked.
 */
function tabbables(node: HTMLElement): HTMLElement[] {
	const elements = [...node.querySelectorAll<HTMLElement>(tabbableSelector)];
	const checked = new Set(
		elements.filter(isRadio).flatMap((radio) => (radio.checked ? [radio.name] : []))
	);
	return elements.filter(
		(element) =>
			element.tabIndex >= 0 &&
			!element.matches(':disabled') &&
			element.checkVisibility() &&
			!(isRadio(element) && !element.checked && checked.has(element.name))
	);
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
	 * Tab reaches, else the content itself. The content calls it once it is open in the DOM.
	 */
	focusOnOpen() {
		const node = this.contentNode;
		if (!node) return;
		const target = node.querySelector<HTMLElement>('[autofocus]') ?? tabbables(node)[0] ?? node;
		target.focus({ preventScroll: true });
	}

	/** Listeners for the trigger. */
	attachTrigger = (node: HTMLElement) => {
		this.triggerNode = node;
		const stop = onTriggerClick(node, () => {
			if (this.open) this.hide();
			else this.show();
		});
		return () => {
			stop();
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
			on(node, 'keydown', (event) => {
				if (event.key !== 'Tab' || event.defaultPrevented || !this.open) return;
				const trigger = this.triggerNode;
				if (!trigger) return;
				const list = tabbables(node);
				const edge = event.shiftKey
					? event.target === node || event.target === list[0]
					: event.target === (list.at(-1) ?? node);
				if (!edge) return;
				// Shift+Tab stops on the trigger. Tab goes on from it: the browser moves focus from the
				// element focused when the key's default action runs.
				if (event.shiftKey) event.preventDefault();
				trigger.focus();
			})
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
		const off = [
			on(
				document,
				'pointerdown',
				(event) => {
					const target = event.target;
					if (!(target instanceof Node) || this.#inside(target)) return;
					this.hide('outside');
					// A press on the backdrop of the dialog the popover is in closes only the popover.
					if (target instanceof HTMLDialogElement && target.contains(this.contentNode)) {
						swallowClick();
					}
				},
				{ capture: true }
			),
			on(document, 'focusin', (event) => {
				if (event.target instanceof Node && !this.#inside(event.target)) this.hide('focus');
			}),
			// Escape is for the innermost open layer, which prevents the Escape it closes on. A nested
			// layer that listens before this one has prevented it already; one that listens after, as a
			// tooltip opened inside does, is still open here, so this layer is not innermost.
			on(document, 'keydown', (event) => {
				if (event.key !== 'Escape' || event.defaultPrevented || !this.layer.innermost) return;
				// An Escape that cancels a composition in a field inside is for the input method.
				if (isComposing(event)) return;
				// Prevented, so a dialog around the popover stays open.
				event.preventDefault();
				this.hide();
			})
		];
		return () => {
			for (const stop of off) stop();
		};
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
