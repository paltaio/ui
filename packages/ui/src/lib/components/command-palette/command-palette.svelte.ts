import { DEV } from 'esm-env';
import { createContext } from 'svelte';
import type { Direction } from '../../config/context.js';
import type { HotkeyDefinition } from '../../keys/shortcut.js';
import type { CommandGroup, CommandItem, CommandPage, CommandRunContext } from './types.js';

export interface CommandPaletteOptions {
	readonly open: boolean;
	/** Sets `open` and calls `onOpenChange`. */
	setOpen(open: boolean): void;
	readonly root: CommandPage;
	readonly pages: readonly CommandPage[];
	/** Sets `pages`; `notify` calls `onPagesChange`. */
	setPages(pages: readonly CommandPage[], notify: boolean): void;
	readonly query: string;
	/** Sets `query`; `notify` calls `onQueryChange`. */
	setQuery(query: string, notify: boolean): void;
	/** The keys that open and close the palette, or `false`. */
	readonly shortcut: HotkeyDefinition | string | false;
	/** The shortcut in `aria-keyshortcuts` syntax, while one is in force. */
	readonly keyShortcuts: string | undefined;
	onRun(item: CommandItem, context: CommandRunContext): void;
	readonly dir: Direction;
}

/** What a push keeps for the page under the new one. */
interface StackEntry {
	/** The id of the page pushed at this depth. */
	readonly pageId: string;
	/** The query of the page under it when it was pushed. */
	readonly query: string;
	/** The DOM id of the row that opened it. */
	readonly opener: string | null;
}

/** The state shared by the parts of one `CommandPalette`. */
export class CommandPaletteState {
	readonly id: string;
	readonly listboxId: string;
	readonly #options: CommandPaletteOptions;
	/** Per depth above the root, for the page at that depth. */
	#entries: StackEntry[] = [];
	/** Set by a push or a pop, so `follow()` leaves the query as they set it. */
	#own = false;
	/** The depth and id of the top page `follow()` saw last; `null` before its first run. */
	#top: string | null = null;
	#lastQuery = '';
	/** Whether a run closed the palette, and what that run returned, until the exit ends. */
	#ran = false;
	#result: HTMLElement | null | void = undefined;

	constructor(options: CommandPaletteOptions, id: string) {
		this.#options = options;
		this.id = id;
		this.listboxId = `${id}-listbox`;
	}

	get open() {
		return this.#options.open;
	}

	setOpen(open: boolean) {
		this.#options.setOpen(open);
	}

	get root() {
		return this.#options.root;
	}

	/** The root, then every page above it. */
	get stack(): readonly CommandPage[] {
		return [this.#options.root, ...this.#options.pages];
	}

	/** The page on top of the stack. */
	get page(): CommandPage {
		return this.#options.pages.at(-1) ?? this.#options.root;
	}

	/** How many pages sit above the root. */
	get depth() {
		return this.#options.pages.length;
	}

	get query() {
		return this.#options.query;
	}

	/** Sets the query for the user, calling `onQueryChange`. */
	setQuery(query: string) {
		if (query !== this.#options.query) this.#options.setQuery(query, true);
	}

	get shortcut() {
		return this.#options.shortcut;
	}

	get keyShortcuts() {
		return this.#options.keyShortcuts;
	}

	get dir() {
		return this.#options.dir;
	}

	/** Pushes the page, keeping the query of the page under it and the row that opened it. */
	push(page: CommandPage, opener: string | null) {
		const depth = this.depth;
		this.#entries = [
			...this.#entries.slice(0, depth),
			{ pageId: page.id, query: this.query, opener }
		];
		this.#own = true;
		this.#options.setPages([...this.#options.pages, page], true);
		this.setQuery('');
	}

	/**
	 * Pops to the page at `depth`, 0 for the root, and puts back its query. Returns the DOM id of
	 * the row that opened the page above it, while that page is the one pushed from it.
	 */
	pop(depth: number): string | null {
		const pages = this.#options.pages;
		const entry = this.#entries[depth];
		const kept = entry?.pageId === pages[depth].id ? entry : undefined;
		this.#entries = this.#entries.slice(0, depth);
		this.#own = true;
		this.#options.setPages(pages.slice(0, depth), true);
		this.setQuery(kept?.query ?? '');
		return kept?.opener ?? null;
	}

	/**
	 * Called whenever `pages` or `query` change. Keeps the saved queries of the pages that are still
	 * at their depth, and clears the query when the app changes the top page without setting it.
	 */
	follow() {
		const pages = this.#options.pages;
		const keep = this.#entries.findIndex((entry, depth) => entry.pageId !== pages[depth]?.id);
		if (keep !== -1) this.#entries = this.#entries.slice(0, keep);
		const top = `${pages.length}:${this.page.id}`;
		const query = this.#options.query;
		if (!this.#own && this.#top !== null && top !== this.#top && query === this.#lastQuery) {
			if (query !== '') this.#options.setQuery('', false);
		}
		this.#own = false;
		this.#top = top;
		this.#lastQuery = this.#options.query;
	}

	/**
	 * Runs the item as Enter does: closes the palette first unless `keepOpen`, then calls `run` in
	 * the same event, then `onRun`.
	 */
	run(item: CommandItem, event: KeyboardEvent | MouseEvent) {
		if (!item.run) return;
		const context: CommandRunContext = { query: this.query, page: this.page, event };
		if (!item.keepOpen) {
			this.#ran = true;
			this.#result = undefined;
			this.setOpen(false);
		}
		const result = item.run(context);
		if (!item.keepOpen) this.#result = result;
		this.#options.onRun(item, context);
	}

	/** Drops a run that closed the palette, as a reopen during its exit does. */
	clearRun() {
		this.#ran = false;
		this.#result = undefined;
	}

	/**
	 * Called once the exit has ended. After a run it puts the palette back on the root with an
	 * empty query, and moves focus to what the run returned: an element, nowhere for `null`, or
	 * where the dialog returns it for nothing.
	 */
	closeAutoFocus(event: Event) {
		if (!this.#ran) return;
		const result = this.#result;
		this.clearRun();
		this.#own = true;
		this.#entries = [];
		this.#options.setPages([], false);
		this.#options.setQuery('', false);
		if (result === null) {
			event.preventDefault();
		} else if (result instanceof HTMLElement && result.isConnected) {
			event.preventDefault();
			result.focus();
		}
	}
}

/**
 * The answers of the current page's `load`. An answer whose call was aborted, by a newer call or
 * by the palette closing, is dropped, also when `load` ignored the signal.
 */
export class CommandLoad {
	/** The groups of the last answer, for the page of the last call. */
	loaded: readonly CommandGroup[] | null = $state.raw(null);
	/** While a call runs. */
	busy = $state(false);
	/** The key of the page of the last call. */
	#page: string | null = null;

	/**
	 * Calls the page's `load` with the query; `signal` aborts when the next call starts. `key` is the
	 * page's depth and id: the loaded groups belong to it, whatever object holds the page.
	 */
	call(key: string, page: CommandPage, query: string, signal: AbortSignal) {
		if (key !== this.#page) {
			this.loaded = null;
			this.#page = key;
		}
		if (!page.load) {
			this.busy = false;
			return;
		}
		this.busy = true;
		let answer: Promise<readonly CommandGroup[]>;
		try {
			answer = page.load(query, signal);
		} catch (error) {
			answer = Promise.reject(error);
		}
		answer.then(
			(groups) => {
				if (signal.aborted) return;
				this.loaded = groups;
				this.busy = false;
			},
			(error: unknown) => {
				if (signal.aborted) return;
				this.busy = false;
				if (error instanceof DOMException && error.name === 'AbortError') return;
				this.loaded = null;
				if (DEV) console.error(error);
			}
		);
	}
}

const [getContext, setContext] = createContext<CommandPaletteState>();

export function getCommandPalette(component: string): CommandPaletteState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside CommandPalette.Root`);
	}
}

export { setContext as setCommandPalette };
