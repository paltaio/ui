import type { Attachment } from 'svelte/attachments';

export type TabsOrientation = 'horizontal' | 'vertical';

/**
 * `automatic` selects a tab as the arrow keys move focus to it. `manual` only moves focus, and
 * Enter or Space selects the focused tab.
 */
export type TabsActivation = 'automatic' | 'manual';

/**
 * `line` underlines the selected tab; `segmented` raises it in a track. `glide` raises it in a
 * track that scrolls, and slides the selected tab to the middle.
 */
export type TabsVariant = 'line' | 'segmented' | 'glide';

/** What the `child` snippet of `Tabs.Trigger` spreads onto its element. */
export interface TabsTriggerChildProps {
	id: string;
	role: 'tab';
	'aria-selected': 'true' | 'false';
	'aria-controls': string | undefined;
	tabindex: 0 | -1;
	disabled: boolean;
	'data-state': 'active' | 'inactive';
	'data-disabled': '' | undefined;
	'data-closable': '' | undefined;
	'aria-keyshortcuts': 'Delete' | undefined;
	/** The id of the close button for screen readers, on the selected closable tab. */
	'aria-actions': string | undefined;
	[key: symbol]: Attachment<HTMLElement>;
}
