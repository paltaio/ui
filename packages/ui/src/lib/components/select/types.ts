import type { Attachment } from 'svelte/attachments';
import type { Align, Side } from '../../overlay/floating.svelte.js';

export type SelectSide = Side;
export type SelectAlign = Align;

/** What the `child` snippet of `Select.Trigger` spreads onto its element. */
export interface SelectTriggerChildProps {
	id: string;
	type: 'button';
	role: 'combobox';
	'aria-haspopup': 'listbox';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'aria-activedescendant': string | undefined;
	'aria-required': 'true' | undefined;
	disabled: boolean;
	'data-state': 'open' | 'closed';
	'data-placeholder': '' | undefined;
	[key: symbol]: Attachment<HTMLElement>;
}
