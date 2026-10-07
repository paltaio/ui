import type { Attachment } from 'svelte/attachments';

export type DropdownMenuSide = 'top' | 'right' | 'bottom' | 'left';
export type DropdownMenuAlign = 'start' | 'center' | 'end';

/** What the `child` snippet of `DropdownMenu.Trigger` spreads onto its element. */
export interface DropdownMenuTriggerChildProps {
	id: string;
	'aria-haspopup': 'menu';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}
