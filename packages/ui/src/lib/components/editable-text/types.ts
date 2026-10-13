import type { Attachment } from 'svelte/attachments';

/** What the `child` snippet of `EditableText.Trigger` spreads onto its element. */
export interface EditableTextTriggerChildProps {
	'data-state': 'view' | 'editing';
	'data-disabled': '' | undefined;
	disabled: boolean;
	[key: symbol]: Attachment<HTMLElement>;
}

/** What the `child` snippet of `EditableText.Cancel` spreads onto its element. */
export type EditableTextCancelChildProps = Omit<EditableTextTriggerChildProps, 'data-state'>;
