/** English text for every built-in string palta components render. */
export const defaultMessages = {
	/** Name of a code block that has no language. */
	code: 'Code',
	/** Name of a code block. `{language}` is its language label. */
	codeIn: '{language} code',
	collapsed: 'Collapsed',
	copied: 'Copied',
	copy: 'Copy',
	copyFailed: 'Copy failed',
	dropFiles: 'Drop files to attach',
	/** How to edit text that a double click turns into a field. */
	editOnDoubleClick: 'Double-click, or press Enter or F2, to edit',
	jumpToLatest: 'Jump to latest',
	loading: 'Loading',
	panel: 'Panel',
	/** The name of a pasted image that comes without one, before its extension. */
	pastedImage: 'Pasted image',
	/** `{size}` is the number. */
	percent: '{size} percent',
	/** `{size}` is the number. */
	pixels: '{size} pixels',
	/** `{name}` is the file name. */
	removeFile: 'Remove {name}',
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
	/** `{name}` is the file name. */
	retryUpload: 'Retry upload of {name}',
	sidebar: 'Sidebar',
	toggleSidebar: 'Toggle sidebar',
	uploadFailed: 'Upload failed',
	/** `{name}` is the file name. */
	uploading: 'Uploading {name}'
} as const satisfies Record<string, string>;

export type Messages = { readonly [K in keyof typeof defaultMessages]: string };
