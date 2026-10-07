import type { Attachment } from 'svelte/attachments';

/**
 * The edge a sheet slides in from. `start` and `end` follow the text direction of the page around
 * the content.
 */
export type DialogSide = 'top' | 'right' | 'bottom' | 'left' | 'start' | 'end';

/** What a press on the backdrop does: `close` closes the dialog, `ignore` keeps it open. */
export type DialogInteractOutsideBehavior = 'close' | 'ignore';

/** What Escape does: `close` closes the dialog, `ignore` keeps it open. */
export type DialogEscapeKeydownBehavior = 'close' | 'ignore';

/** What the `child` snippet of `Dialog.Trigger` spreads onto its element. */
export interface DialogTriggerChildProps {
	'aria-haspopup': 'dialog';
	'aria-expanded': 'true' | 'false';
	'aria-controls': string | undefined;
	'data-state': 'open' | 'closed';
	[key: symbol]: Attachment<HTMLElement>;
}

/**
 * What the `child` snippet of `Dialog.Close`, `AlertDialog.Cancel`, and `AlertDialog.Action`
 * spreads onto its element. `autofocus` is set on the cancel button only.
 */
export interface DialogCloseChildProps {
	autofocus?: true;
	[key: symbol]: Attachment<HTMLElement>;
}
