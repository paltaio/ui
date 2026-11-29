import { untrack } from 'svelte';
import { ListCore } from '../../overlay/list-core.svelte.js';
import { Typeahead } from '../../overlay/list.js';

interface PresetListOptions {
	/** Whether the list shows in the open panel. */
	active(): boolean;
	/** The index of the checked option, or -1. */
	selected(): number;
	/** Chooses the option at `index`. */
	choose(index: number): void;
	/** Closes the panel, for Tab, which then moves focus on as it does. */
	close(): void;
}

/** The preset list a compact picker's trigger drives: highlight, keys and choice. */
export class PresetList {
	readonly core: ListCore;
	readonly #typeahead = new Typeahead();
	readonly #options: PresetListOptions;
	#node: HTMLElement | null = null;

	constructor(options: PresetListOptions) {
		this.#options = options;
		this.core = new ListCore({
			options: () => this.#items(),
			selected: () => this.#items()[options.selected()],
			active: options.active,
			enabled: () => true,
			choose: (option) => options.choose(this.#items().indexOf(option))
		});
	}

	#items() {
		return this.#node ? [...this.#node.querySelectorAll<HTMLElement>('[role="option"]')] : [];
	}

	/** The keys of the trigger while the list shows. Returns whether it took the key. */
	keydown(event: KeyboardEvent): boolean {
		if (!this.#options.active()) return false;
		const items = this.#items();
		const { key } = event;
		if (key === 'Tab') {
			// Not prevented: focus moves on from the trigger, or stays where it cannot.
			this.#options.close();
			return false;
		}
		if (key === 'Home' || key === 'End') {
			event.preventDefault();
			const option = key === 'Home' ? items[0] : items.at(-1);
			if (option) this.core.highlight(option);
			return true;
		}
		if (key === ' ' && !this.#typeahead.typing) {
			event.preventDefault();
			if (this.core.highlighted) this.#options.choose(items.indexOf(this.core.highlighted));
			return true;
		}
		if (this.core.keydown(event)) return true;
		if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
			event.preventDefault();
			this.#typeahead.type(key);
			const index = this.core.highlighted ? items.indexOf(this.core.highlighted) : -1;
			const match = this.#typeahead.match(items, index, (item) => item.textContent ?? '');
			if (match) this.core.highlight(match);
			return true;
		}
		return false;
	}

	attach = (node: HTMLElement) =>
		untrack(() => {
			this.#node = node;
			const off = this.core.attach(node);
			this.core.start('first');
			this.core.sync();
			return () => {
				off();
				this.#typeahead.clear();
				this.core.reset();
				if (this.#node === node) this.#node = null;
			};
		});
}
