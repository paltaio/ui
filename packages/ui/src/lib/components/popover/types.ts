import type { Attachment } from 'svelte/attachments';
import type { Align, Side } from '../../overlay/floating.svelte.js';

export type PopoverSide = Side;
export type PopoverAlign = Align;

/** What the `child` snippet of `Popover.Trigger` spreads onto its element. */
export interface PopoverTriggerChildProps {
	'aria-haspopup': 'dialog';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}

/** What the `child` snippet of `Popover.Close` spreads onto its element. */
export interface PopoverCloseChildProps {
	[key: symbol]: Attachment<HTMLElement>;
}
