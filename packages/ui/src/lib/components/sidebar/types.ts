import type { Attachment } from 'svelte/attachments';
import type { ClassValue } from 'svelte/elements';
import type { TooltipTriggerChildProps } from '../tooltip/types.js';

/** What the `child` snippet of `Sidebar.Trigger` spreads onto its element. */
export interface SidebarTriggerChildProps {
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'aria-keyshortcuts': string | undefined;
	'data-state': 'expanded' | 'collapsed';
	[key: symbol]: Attachment<HTMLElement>;
}

/**
 * What the `child` snippet of `Sidebar.Button` spreads onto its element: the row's own attributes,
 * and those of the tooltip it shows while the panel is collapsed.
 */
export interface SidebarButtonChildProps extends TooltipTriggerChildProps {
	class: ClassValue;
	'data-slot': 'sidebar-button';
	'data-active': '' | undefined;
	'data-disabled': '' | undefined;
	'aria-current': 'page' | undefined;
}
