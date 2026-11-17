import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { focusableSelector, inTabOrder } from '../../focus/tabbable.js';
import type { TabsActivation, TabsOrientation, TabsVariant } from './types.js';

export interface TabsOptions {
	readonly value: string;
	setValue(value: string): void;
	readonly orientation: TabsOrientation;
	readonly activation: TabsActivation;
	readonly onClose: ((value: string) => void) | undefined;
}

/** How one trigger takes part in its tab list. */
export interface TriggerHandle {
	readonly value: string;
	readonly disabled: boolean;
	/** Whether the tab is closable: `closable`, with `onClose` on the root, outside `segmented`, enabled. */
	readonly closable: boolean;
	/** The id of the label of a closable default trigger, which names it without its count or dot. */
	readonly labelId: string | undefined;
}

/**
 * What requested a close: Delete or Backspace, the mark, the middle button, or the close button
 * for screen readers.
 */
type CloseSource = 'key' | 'mark' | 'middle' | 'button';

/** A close request, recorded before `onClose` runs, for when its tab leaves. */
interface CloseRequest {
	value: string;
	source: CloseSource;
	/** The enabled tabs after the closed one, nearest first, then those before it. */
	candidates: string[];
	/** Whether the closed tab was the selected one. */
	selected: boolean;
	/**
	 * Whether focus was in the closed tab, on the close button, or in the panel of the closed tab
	 * when it was the selected one, so it may move.
	 */
	focused: boolean;
}

/** A closed tab that has left, with the tab that follows it. */
interface ClosedTab {
	request: CloseRequest;
	successor: HTMLElement | null;
}

export class TabsState {
	readonly #id: string;
	readonly #options: TabsOptions;
	/** The triggers in the DOM, in the order they mounted. */
	readonly #triggers = new SvelteMap<HTMLElement, TriggerHandle>();
	/** The values of the panels in the DOM. */
	readonly panels = new SvelteSet<string>();
	/** The viewport of the scroll area around the list, when the list scrolls. */
	viewport: HTMLDivElement | null = $state(null);
	/** Set by a glide list, which brings a tab into view by sliding it to the middle. */
	center: ((node: HTMLElement, slide: boolean) => void) | null = null;
	/** Set by `Tabs.List`, which renders the triggers. */
	list: { readonly variant: TabsVariant } | null = null;
	/** The close button for screen readers, while the selected tab is closable. */
	closeButton: HTMLButtonElement | null = $state(null);
	/** The element around the list's `end` content. */
	end: HTMLElement | null = $state(null);
	#request: CloseRequest | null = null;
	/** Set when a closed tab leaves; focus moves once the DOM has updated. */
	closed: ClosedTab | null = $state(null);
	readonly #warned: string[] = [];

	constructor(id: string, options: TabsOptions) {
		this.#id = id;
		this.#options = options;
	}

	get value() {
		return this.#options.value;
	}

	get orientation() {
		return this.#options.orientation;
	}

	get activation() {
		return this.#options.activation;
	}

	get variant(): TabsVariant {
		return this.list?.variant ?? 'line';
	}

	/** Whether the root has `onClose`, without which no tab closes. */
	get closes() {
		return this.#options.onClose !== undefined;
	}

	get closeButtonId() {
		return `${this.#id}-close`;
	}

	get triggers(): HTMLElement[] {
		return [...this.#triggers.keys()];
	}

	/**
	 * The value of the one tab in the tab order: the selected tab, or the first enabled tab when the
	 * selected one is disabled or missing.
	 */
	readonly tabStop = $derived.by(() => {
		let first: string | undefined;
		for (const handle of this.#triggers.values()) {
			if (handle.disabled) continue;
			if (handle.value === this.value) return handle.value;
			first ??= handle.value;
		}
		return first ?? this.value;
	});

	readonly selectedTrigger = $derived.by(() => {
		for (const [node, handle] of this.#triggers) if (handle.value === this.value) return node;
		return null;
	});

	/** Whether the selected tab is closable, which renders the close button for screen readers. */
	readonly selectedCloses = $derived.by(() => {
		const node = this.selectedTrigger;
		return node !== null && this.#triggers.get(node)?.closable === true;
	});

	/**
	 * The id that names the selected tab in the close button's name: its label on a closable default
	 * trigger, so a count or a dot is left out, and the trigger itself otherwise.
	 */
	readonly selectedNameId = $derived.by(() => {
		const node = this.selectedTrigger;
		return (node && this.#triggers.get(node)?.labelId) ?? this.triggerId(this.value);
	});

	// An encoded value holds no whitespace, which would split an id reference in two.
	triggerId(value: string) {
		return `${this.#id}-tab-${encodeURIComponent(value)}`;
	}

	contentId(value: string) {
		return `${this.#id}-panel-${encodeURIComponent(value)}`;
	}

	select(value: string) {
		this.#request = null;
		if (value !== this.value) this.#options.setValue(value);
	}

	/** Logs a development warning once for this root. */
	warn(message: string) {
		if (this.#warned.includes(message)) return;
		this.#warned.push(message);
		console.warn(message);
	}

	/** Requests the close of the selected tab, from the close button for screen readers. */
	closeSelected() {
		const node = this.selectedTrigger;
		const handle = node && this.#triggers.get(node);
		if (node && handle?.closable) this.#requestClose(node, handle, 'button');
	}

	/**
	 * Records what the close changes once the tab leaves, then asks the app to close it. The app
	 * removes the tab from its data, or keeps it.
	 */
	#requestClose(node: HTMLElement, handle: TriggerHandle, source: CloseSource) {
		const tabs = [
			...(node.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])
		];
		const index = tabs.indexOf(node);
		const values = (from: HTMLElement[]) =>
			from.flatMap((tab) => {
				const other = this.#triggers.get(tab);
				return other && !other.disabled ? [other.value] : [];
			});
		const active = document.activeElement;
		const selected = handle.value === this.value;
		// The panel of the selected tab leaves with it, so focus in the panel counts as focus in the tab.
		const panel = selected ? document.getElementById(this.contentId(handle.value)) : null;
		this.#request = {
			value: handle.value,
			source,
			candidates: [...values(tabs.slice(index + 1)), ...values(tabs.slice(0, index).reverse())],
			selected,
			// The screen reader button is pressed with a click that does not focus it.
			focused:
				source === 'button' ||
				(active !== null &&
					(node.contains(active) ||
						active === this.closeButton ||
						panel?.contains(active) === true))
		};
		this.#options.onClose?.(handle.value);
	}

	/**
	 * Runs as a trigger leaves. Once no trigger has the value of the requested close, the tab has
	 * left: the next enabled tab, else the previous enabled one, is selected if the closed tab still is.
	 */
	#leave() {
		const request = this.#request;
		const handles = [...this.#triggers.entries()];
		if (!request || handles.some(([, handle]) => handle.value === request.value)) return;
		this.#request = null;
		let successor: HTMLElement | null = null;
		for (const value of request.candidates) {
			const found = handles.find(
				([node, handle]) => handle.value === value && !handle.disabled && node.isConnected
			);
			if (!found) continue;
			successor = found[0];
			if (this.value === request.value) this.#options.setValue(value);
			break;
		}
		this.closed = { request, successor };
	}

	/**
	 * Moves focus after a closed tab has left and the DOM has updated, if it was in the tab or its panel
	 * at the request and nothing has taken it since. A key moves it to the next enabled tab, else the previous
	 * one, or to the tab the app selected in `onClose`; the screen reader button, the mark and the
	 * middle button to the selected tab. With no tab left it goes to the first control in `end`.
	 */
	settle({ request, successor }: ClosedTab) {
		this.closed = null;
		const active = document.activeElement;
		const free = active === null || active === document.body || active === this.closeButton;
		if (!request.focused || !free) return;
		const target = request.source === 'key' && !request.selected ? successor : this.selectedTrigger;
		if (target) {
			this.#focus(target);
			return;
		}
		const control = [...(this.end?.querySelectorAll<HTMLElement>(focusableSelector) ?? [])].find(
			inTabOrder
		);
		control?.focus();
	}

	/** Scrolls the list, and only the list, so the tab is in view and clear of the edge fades. */
	reveal(node: HTMLElement, slide = true) {
		if (this.center) {
			this.center(node, slide);
			return;
		}
		const viewport = this.viewport;
		if (!viewport) return;
		const style = getComputedStyle(viewport);
		const box = viewport.getBoundingClientRect();
		const rect = node.getBoundingClientRect();
		const start = box.left + (parseFloat(style.scrollPaddingLeft) || 0);
		const end = box.right - (parseFloat(style.scrollPaddingRight) || 0);
		if (rect.left < start) viewport.scrollLeft -= start - rect.left;
		else if (rect.right > end) viewport.scrollLeft += rect.right - end;
	}

	#focus(node: HTMLElement) {
		if (!this.viewport) {
			node.focus();
			return;
		}
		node.focus({ preventScroll: true });
		this.reveal(node);
	}

	#keydown(event: KeyboardEvent, node: HTMLElement, handle: TriggerHandle) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		if ((event.key === 'Delete' || event.key === 'Backspace') && handle.closable) {
			event.preventDefault();
			this.#requestClose(node, handle, 'key');
			return;
		}
		const list = node.closest('[role="tablist"]');
		if (!list) return;
		const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')].filter(
			(tab) => this.#triggers.get(tab)?.disabled === false
		);
		const index = tabs.indexOf(node);
		const vertical = this.orientation === 'vertical';
		// The arrows follow the tabs as laid out: in right-to-left text the next tab is on the left.
		const rtl = !vertical && list.matches(':dir(rtl)');
		let target: HTMLElement | undefined;
		switch (event.key) {
			case vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight':
				target = tabs[(index + 1) % tabs.length];
				break;
			case vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft':
				target = tabs[(index - 1 + tabs.length) % tabs.length];
				break;
			case 'Home':
				target = tabs[0];
				break;
			case 'End':
				target = tabs.at(-1);
				break;
			default:
				return;
		}
		event.preventDefault();
		const next = target && this.#triggers.get(target);
		if (!target || !next) return;
		this.#focus(target);
		if (this.activation === 'automatic') this.select(next.value);
	}

	/** Registers a trigger and adds its listeners, until the returned function runs. */
	attachTrigger(node: HTMLElement, handle: TriggerHandle) {
		this.#triggers.set(node, handle);
		const onMark = (event: Event) =>
			event.target instanceof Element && event.target.closest('[data-slot="tabs-close"]') !== null;
		/** Set while the middle button is down on this tab. */
		let armed = false;
		const disarm = () => (armed = false);
		// The middle button's default is autoscroll on mousedown in Windows, and pasting the
		// primary selection on mouseup in Linux. Canceling pointerdown instead would stop both
		// mouse events, so neither would be canceled.
		const middle = (event: MouseEvent) => {
			if (event.button === 1 && handle.closable) event.preventDefault();
		};
		const off = [
			// Enter and Space click a button, so they select the focused tab in manual activation too.
			on(node, 'click', (event) => {
				if (handle.closable && onMark(event)) this.#requestClose(node, handle, 'mark');
				else if (!handle.disabled) this.select(handle.value);
			}),
			on(node, 'keydown', (event) => this.#keydown(event, node, handle)),
			// A press on the mark leaves focus where it is.
			on(node, 'mousedown', (event) => {
				if (event.button === 0 && handle.closable && onMark(event)) event.preventDefault();
				middle(event);
			}),
			on(node, 'mouseup', middle),
			on(node, 'pointerdown', (event) => {
				if (event.button === 1 && handle.closable) armed = true;
			}),
			on(node, 'pointerup', (event) => {
				const close = armed && event.button === 1 && handle.closable;
				armed = false;
				if (close) this.#requestClose(node, handle, 'middle');
			}),
			on(node, 'pointerleave', disarm),
			on(node, 'pointercancel', disarm)
		];
		return () => {
			for (const stop of off) stop();
			if (this.#triggers.get(node) === handle) this.#triggers.delete(node);
			this.#leave();
		};
	}
}

const [getContext, setContext] = createContext<TabsState>();

export { setContext as setTabs };

export function getTabs(component: string): TabsState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside Tabs.Root`);
	}
}
