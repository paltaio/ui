import { createContext } from 'svelte';

export interface DialogRootOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
}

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
