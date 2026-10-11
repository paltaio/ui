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
	resizePanel: 'Resize panel',
	sidebar: 'Sidebar',
	toggleSidebar: 'Toggle sidebar'
} as const satisfies Record<string, string>;

export type Messages = { readonly [K in keyof typeof defaultMessages]: string };
