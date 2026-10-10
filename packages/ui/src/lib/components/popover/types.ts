import type { Snippet } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
import type { IconData } from '../../icons/types.js';
import type { Align, Side } from '../../overlay/floating.svelte.js';
import type { ButtonSize, ButtonVariant } from '../button/context.js';

export type PopoverSide = Side;
export type PopoverAlign = Align;

/** What the `child` snippet of `Popover.Trigger` spreads onto its element. */
export interface PopoverTriggerChildProps {
	'aria-haspopup': 'dialog';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}

/** What the `child` snippet of `Popover.Close` spreads onto its element. */
export interface PopoverCloseChildProps {
	[key: symbol]: Attachment<HTMLElement>;
}

/** The `Button` props of `Popover.Trigger` and `Popover.Close`. */
export interface PopoverButtonProps extends Omit<
	HTMLButtonAttributes,
	'class' | 'children' | 'disabled'
> {
	/** Defaults to `soft`. */
	variant?: ButtonVariant;
	/** Defaults to `md`. */
	size?: ButtonSize;
	/** Shown before the children. With no children the button is square and needs an `aria-label`. */
	icon?: IconData;
	disabled?: boolean;
	/** Shows a spinner and ignores activation, as on `Button`. */
	loading?: boolean;
	loadingLabel?: string;
	class?: ClassValue;
	children?: Snippet;
	ref?: HTMLElement | null;
}
