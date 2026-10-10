import type { Attachment } from 'svelte/attachments';
import type { Align, Side } from '../../overlay/floating.svelte.js';

export type TooltipSide = Side;
export type TooltipAlign = Align;

/** What the `child` snippet of `Tooltip.Trigger` spreads onto its element. */
export interface TooltipTriggerChildProps {
	'aria-describedby': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}
