import type { Attachment } from 'svelte/attachments';

export type TooltipSide = 'top' | 'right' | 'bottom' | 'left';
export type TooltipAlign = 'start' | 'center' | 'end';

/** What the `child` snippet of `Tooltip.Trigger` spreads onto its element. */
export interface TooltipTriggerChildProps {
	'aria-describedby': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}
