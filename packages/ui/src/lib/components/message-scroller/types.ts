import type { Attachment } from 'svelte/attachments';
import type { ClassValue } from 'svelte/elements';

/** Where a `MessageScroller` transcript shorter than its viewport sits. */
export type MessageScrollerAlign = 'start' | 'end';

/** What the `child` snippet of `MessageScroller.Jump` spreads onto its element. */
export interface MessageScrollerJumpChildProps {
	type: 'button';
	onclick: (event: MouseEvent) => void;
	/** Places the control over the bottom of the viewport and hides it at the end. */
	class: ClassValue;
	'data-slot': 'message-scroller-jump';
	'data-state': 'visible' | 'hidden';
	[key: symbol]: Attachment<HTMLElement>;
}
