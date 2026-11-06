import type { Attachment } from 'svelte/attachments';

/** What the `child` snippet of `ContextMenu.Trigger` spreads onto its element. */
export interface ContextMenuTriggerChildProps {
	'data-slot': 'context-menu-trigger';
	'data-state': 'open' | 'closed';
	'data-disabled': '' | undefined;
	'data-touch-press': '' | undefined;
	[key: symbol]: Attachment<HTMLElement>;
}
