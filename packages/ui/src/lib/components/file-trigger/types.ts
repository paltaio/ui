import type { Attachment } from 'svelte/attachments';

/** What the `child` snippet of `FileTrigger` spreads onto its element. */
export interface FileTriggerChildProps {
	disabled: boolean;
	[key: symbol]: Attachment<HTMLElement>;
}
