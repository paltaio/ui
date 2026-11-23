import type { Attachment } from 'svelte/attachments';

/**
 * The edge a sheet slides in from. `start` and `end` follow the text direction of the page around
 * the content.
 */
export type DialogSide = 'top' | 'right' | 'bottom' | 'left' | 'start' | 'end';

/** The width of a dialog: `md` is `--palta-measure-dialog`, `lg` `--palta-measure-dialog-wide`. */
export type DialogSize = 'md' | 'lg';

/**
 * The height of a dialog: `fit` follows its content up to the viewport, `fixed` is
 * `--palta-measure-dialog-block` whatever its content, also capped by the viewport.
 */
export type DialogHeight = 'fit' | 'fixed';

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
