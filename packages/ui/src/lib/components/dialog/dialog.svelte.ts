import { createContext, untrack } from 'svelte';

export interface DialogRootOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
}

export type DialogPart = 'header' | 'body' | 'footer';

const order: readonly DialogPart[] = ['header', 'body', 'footer'];

/** The state shared by the parts of one `Dialog` or `AlertDialog`. */
export class DialogRootState {
	readonly contentId: string;
	readonly titleId: string;
	readonly descriptionId: string;
	/** Set for an `AlertDialog`: the role is `alertdialog` and a press on the backdrop does nothing. */
	readonly alert: boolean;
	readonly #options: DialogRootOptions;

	/** Whether each element is in the DOM, so references only point at elements that exist. */
	contentMounted: boolean = $state(false);
	titleMounted: boolean = $state(false);
	descriptionMounted: boolean = $state(false);
	/** How many of each kind of part, `Dialog.Header`, `Dialog.Body` and `Dialog.Footer`, are in the DOM. */
	parts: Record<DialogPart, number> = $state({ header: 0, body: 0, footer: 0 });
	/** Gets focus back on close when the element focused before opening is gone. */
	triggerNode: HTMLElement | null = null;

	constructor(options: DialogRootOptions, id: string, alert: boolean) {
		this.#options = options;
		this.contentId = `${id}-content`;
		this.titleId = `${id}-title`;
		this.descriptionId = `${id}-description`;
		this.alert = alert;
	}

	get open() {
		return this.#options.open;
	}

	/** The prefix of every part's `data-slot`. */
	get slot() {
		return this.alert ? 'alert-dialog' : 'dialog';
	}

	setOpen(open: boolean) {
		this.#options.setOpen(open);
	}

	/** The kinds of part in the DOM, in the order `header body footer`, or undefined with none. */
	get partKinds(): string | undefined {
		return order.filter((kind) => this.parts[kind] > 0).join(' ') || undefined;
	}

	/** An attachment that counts its element as a part of that kind while it is in the DOM. */
	attachPart(kind: DialogPart) {
		return () => {
			untrack(() => this.parts[kind]++);
			return () => {
				untrack(() => this.parts[kind]--);
			};
		};
	}
}

const [getRootContext, setRootContext] = createContext<DialogRootState>();

export { setRootContext as setDialogRoot };

export function getDialogRoot(component: string): DialogRootState {
	try {
		return getRootContext();
	} catch {
		throw new Error(`${component} must be inside Dialog.Root or AlertDialog.Root`);
	}
}
