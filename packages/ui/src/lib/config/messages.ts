/** English text for every built-in string palta components render. */
export const defaultMessages = {
	collapsed: 'Collapsed',
	/** How to edit text that a double click turns into a field. */
	editOnDoubleClick: 'Double-click, or press Enter or F2, to edit',
	loading: 'Loading',
	panel: 'Panel',
	/** `{size}` is the number. */
	percent: '{size} percent',
	/** `{size}` is the number. */
	pixels: '{size} pixels',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderCanceled: 'Move canceled. {item} is back at position {position} of {count}.',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderDropped: '{item} dropped at position {position} of {count}.',
	reorderInstructions:
		'Press Space or Enter to pick up. Move with the arrow keys, Home, and End. Press Space or Enter to drop, or Escape to cancel.',
	/** `{item}` is the item's label. */
	reorderItem: 'Reorder {item}',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderMoved: '{item} moved to position {position} of {count}.',
	/** `{item}` is the item's label, `{position}` its position from 1, `{count}` the item count. */
	reorderPickedUp: '{item} picked up at position {position} of {count}.',
	resizePanel: 'Resize panel',
	sidebar: 'Sidebar',
	toggleSidebar: 'Toggle sidebar'
} as const satisfies Record<string, string>;

export type Messages = { readonly [K in keyof typeof defaultMessages]: string };
