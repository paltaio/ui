import type { Attachment } from 'svelte/attachments';

/** Where a card wraps: `narrow` for a sentence or two, `wide` for code or a list of links. */
export type HoverCardWidth = 'narrow' | 'wide';

/** What the `child` snippet of `HoverCard.Trigger` spreads onto its element. */
export interface HoverCardTriggerChildProps {
	'aria-haspopup': 'dialog';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'aria-describedby': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}
