import { createContext } from 'svelte';

export interface CollapsibleRootOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly disabled: boolean;
}

export class CollapsibleRootState {
	readonly contentId: string;
	readonly #options: CollapsibleRootOptions;

	/** Whether the content element is in the DOM, so the trigger only points at one that exists. */
	contentMounted: boolean = $state(false);

	constructor(options: CollapsibleRootOptions, contentId: string) {
		this.#options = options;
		this.contentId = contentId;
	}

	get open() {
		return this.#options.open;
	}

	get disabled() {
		return this.#options.disabled;
	}

	toggle() {
		if (this.disabled) return;
		this.#options.setOpen(!this.open);
	}

	/** Opens for page search. Returns whether it opened. */
	reveal() {
		if (this.open || this.disabled) return false;
		this.#options.setOpen(true);
		return true;
	}
}

const [getRootContext, setRootContext] = createContext<CollapsibleRootState>();

export { setRootContext as setCollapsibleRoot };

export function getCollapsibleRoot(component: string): CollapsibleRootState {
	try {
		return getRootContext();
	} catch {
		throw new Error(`${component} must be inside Collapsible.Root`);
	}
}
