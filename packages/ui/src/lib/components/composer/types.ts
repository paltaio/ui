import type { Attachment } from 'svelte/attachments';

/** Upload state of a label, kept beside the value and given to the `label` snippet. */
export interface LabelState {
	status: 'ready' | 'uploading' | 'error';
	/** Upload progress from 0 to 1. */
	progress?: number;
	error?: string;
}

/** The trigger character and the text typed after it, while a picker query is open. */
export interface ComposerQuery {
	char: string;
	text: string;
}

export type ComposerSide = 'top' | 'bottom';
export type ComposerAlign = 'start' | 'center' | 'end';

/** What the `child` snippet of `Composer.Send` spreads onto its element. */
export interface ComposerSendChildProps {
	disabled: boolean;
	[key: symbol]: Attachment<HTMLElement>;
}
