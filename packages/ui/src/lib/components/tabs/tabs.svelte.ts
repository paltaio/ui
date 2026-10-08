import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import type { TabsActivation, TabsOrientation } from './types.js';

export interface TabsOptions {
	readonly value: string;
	setValue(value: string): void;
	readonly orientation: TabsOrientation;
	readonly activation: TabsActivation;
}

/** How one trigger takes part in its tab list. */
export interface TriggerHandle {
	readonly value: string;
	readonly disabled: boolean;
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

	// An encoded value holds no whitespace, which would split an id reference in two.
	triggerId(value: string) {
		return `${this.#id}-tab-${encodeURIComponent(value)}`;
	}

	contentId(value: string) {
		return `${this.#id}-panel-${encodeURIComponent(value)}`;
	}

	select(value: string) {
		if (value !== this.value) this.#options.setValue(value);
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

	#keydown(event: KeyboardEvent, node: HTMLElement) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		const list = node.closest('[role="tablist"]');
		if (!list) return;
		const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')].filter(
			(tab) => this.#triggers.get(tab)?.disabled === false
		);
		const index = tabs.indexOf(node);
		const vertical = this.orientation === 'vertical';
		// The arrows follow the tabs as laid out: in right-to-left text the next tab is on the left.
		const rtl = !vertical && getComputedStyle(list).direction === 'rtl';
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
		const handle = target && this.#triggers.get(target);
		if (!target || !handle) return;
		this.#focus(target);
		if (this.activation === 'automatic') this.select(handle.value);
	}

	/** Registers a trigger and adds its listeners, until the returned function runs. */
	attachTrigger(node: HTMLElement, handle: TriggerHandle) {
		this.#triggers.set(node, handle);
		const off = [
			// Enter and Space click a button, so they select the focused tab in manual activation too.
			on(node, 'click', () => {
				if (!handle.disabled) this.select(handle.value);
			}),
			on(node, 'keydown', (event) => this.#keydown(event, node))
		];
		return () => {
			for (const stop of off) stop();
			if (this.#triggers.get(node) === handle) this.#triggers.delete(node);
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
