import type { Attachment } from 'svelte/attachments';

/** What the `child` snippet of `Collapsible.Trigger` spreads onto its element. */
export interface CollapsibleTriggerChildProps {
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'data-state': 'open' | 'closed';
	'data-disabled': '' | undefined;
	disabled: boolean;
	[key: symbol]: Attachment<HTMLElement>;
}
