import type { Snippet } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import type { IconData } from '../../icons/types.js';
import type { MatchRanges } from '../../overlay/score.js';
import type { HotkeyDefinition } from '../../keys/shortcut.js';

/** What `run` and `onRun` get. */
export interface CommandRunContext {
	/** The query when the item ran, before any reset. */
	readonly query: string;
	/** The page the item is on. */
	readonly page: CommandPage;
	/** The key or click that ran it. */
	readonly event: KeyboardEvent | MouseEvent;
}

/** One row of the palette: it runs a command, or opens a page. */
export type CommandItem = {
	/** Unique in its group. Keys the row and the highlight. */
	readonly id: string;
	readonly label: string;
	/** Also matched by the search, at a lower weight than the label. */
	readonly keywords?: readonly string[];
	/** End column, such as a project or a time. Under the label on narrow screens. */
	readonly detail?: string;
	readonly icon?: IconData;
	/**
	 * Shown as key caps, and runs the item while its page is open. On an item from `load` it shows
	 * and is not bound.
	 */
	readonly shortcut?: HotkeyDefinition;
	/** `true` or `false` marks the row as checked or not; `undefined` gives it no check. */
	readonly checked?: boolean;
	/** Shown, and skipped by the keys and the pointer. */
	readonly disabled?: boolean;
	/** Shown only while the query matches it. */
	readonly searchOnly?: boolean;
	/** The footer's word for Enter on this row. Defaults to the `commandOpen` or `commandRun` message. */
	readonly verb?: string;
} & (
	| {
			/**
			 * Called on Enter, a click or the item's shortcut. The palette closes first unless
			 * `keepOpen`. Returns where focus goes once the palette has closed: an element, `null` to
			 * move none, or nothing for the element that had focus before it opened. Start async work
			 * inside it and return nothing of it: `run: () => void goto(url)`.
			 */
			readonly run: (context: CommandRunContext) => HTMLElement | null | void;
			/** Keeps the palette open, with its query and highlight, after a run. */
			readonly keepOpen?: boolean;
			readonly page?: never;
	  }
	| {
			/** Opened in the palette on Enter or a click. */
			readonly page: CommandPage;
			readonly run?: never;
			readonly keepOpen?: never;
	  }
);

/** A list of items under an optional heading. */
export interface CommandGroup {
	/** Unique in its page. */
	readonly id: string;
	/** Visible heading, which names the group. */
	readonly heading?: string;
	readonly items: readonly CommandItem[];
	/**
	 * `'empty'`: only while the query is empty, as pinned or recent items. `'query'`: only while it
	 * is not. Defaults to `'always'`. Ignored for a fallback group.
	 */
	readonly show?: 'always' | 'empty' | 'query';
	/** How many rows show while there is a query; a "Show N more" row shows the rest. */
	readonly limit?: number;
	/**
	 * Shown only while there is a query, after every other group, neither filtered nor ranked. Its
	 * first row takes the highlight when nothing else matches, and Mod+Enter runs it.
	 */
	readonly fallback?: boolean;
}

/** One page of the palette: the root, or one an item opens. */
export interface CommandPage {
	/**
	 * Unique in the stack. The palette knows a page by its id at its place in the stack: a new page
	 * object with the same id updates the rows in place.
	 */
	readonly id: string;
	/** The crumb, the name of the field and the list, and the placeholder unless `placeholder`. */
	readonly label: string;
	readonly placeholder?: string;
	readonly groups?: readonly CommandGroup[];
	/**
	 * Groups from elsewhere, shown after `groups` as they come, neither filtered nor ranked. Called
	 * when the page shows and on each change of the query; the signal aborts when a newer call
	 * starts or the palette closes.
	 */
	readonly load?: (query: string, signal: AbortSignal) => Promise<readonly CommandGroup[]>;
}

/** What the `child` snippet of `CommandPalette.Trigger` spreads onto its element. */
export interface CommandPaletteTriggerChildProps {
	'aria-haspopup': 'dialog';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'aria-keyshortcuts': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}

/** Renders the icon and the label of an item's row, with whether it is highlighted and the parts of the label the query matched. */
export type CommandRowSnippet = Snippet<
	[CommandItem, { highlighted: boolean; ranges: MatchRanges }]
>;
