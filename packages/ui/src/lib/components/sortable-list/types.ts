import type { Attachment } from 'svelte/attachments';

/** The old and new index of the item a reorder moved. */
export interface SortableListMove {
	from: number;
	to: number;
}

/** What the `item` snippet of `SortableList.Root` gets with each item. */
export interface SortableListItemContext {
	/** The position of the item, from 0. */
	readonly index: number;
	/** Whether the item is picked up by the keyboard or dragged by a pointer. */
	readonly dragging: boolean;
	/**
	 * Moves the item to the index `to`, kept within the list, as a key move does: it replaces
	 * `items`, calls `onReorder`, and announces the new position.
	 */
	move(to: number): void;
}

/** What the `child` snippet of `SortableList.Handle` spreads onto its element. */
export interface SortableListHandleChildProps {
	'aria-label': string;
	'aria-describedby': string;
	disabled: boolean;
	'aria-disabled': 'true' | undefined;
	'data-state': 'dragging' | undefined;
	'data-disabled': '' | undefined;
	'data-sortable-list-handle': '';
	[key: symbol]: Attachment<HTMLElement>;
}
