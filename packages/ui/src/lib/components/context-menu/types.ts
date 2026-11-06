import type { Attachment } from 'svelte/attachments';

/** What the `child` snippet of `ContextMenu.Trigger` spreads onto its element. */
export interface ContextMenuTriggerChildProps {
	'data-context-menu-area': '' | 'disabled';
	'data-state': 'open' | 'closed';
	'data-touch-press': '' | undefined;
	[key: symbol]: Attachment<HTMLElement>;
}
