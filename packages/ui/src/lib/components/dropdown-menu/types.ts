import type { Attachment } from 'svelte/attachments';
import type { HTMLAnchorAttributes } from 'svelte/elements';
import type { Align, Side } from '../../overlay/floating.svelte.js';

export type DropdownMenuSide = Side;
export type DropdownMenuAlign = Align;

/** What the `child` snippet of `DropdownMenu.Trigger` spreads onto its element. */
export interface DropdownMenuTriggerChildProps {
	id: string;
	'aria-haspopup': 'menu';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}

/** The attributes only a link takes; a disabled link item is a `<div>` without them. */
export type AnchorOnly = Pick<
	HTMLAnchorAttributes,
	'download' | 'hreflang' | 'media' | 'ping' | 'referrerpolicy' | 'rel' | 'target' | 'type'
>;
