import { createContext } from 'svelte';

/** What a `Label` inside an editor tells the editor. */
export interface HostedLabel {
	/** The accessible name: description, text, and upload state. */
	name(): string;
	/** Whether the label has a menu. */
	hasActions(): boolean;
	/** Whether its menu is open. */
	isOpen(): boolean;
	/** Opens its menu with the first item focused. */
	show(): void;
}

/**
 * The editor a `Label` renders in, which the composer's label view provides. Inside it the label
 * is an image named by its description and text, and its menu button takes no tab stop.
 */
export interface LabelHost {
	readonly kind: string;
	/** Whether the label is the editor's selection. */
	readonly selected: boolean;
	/** Registers the label with the editor; returns the function that removes it. */
	connect(label: HostedLabel): () => void;
	/** Selects the label in the editor. */
	select(): void;
	/** Focuses the editor with the label selected, if it is still there, and returns the editor. */
	restore(): HTMLElement | null;
}

const [getContext, setContext, hasContext] = createContext<LabelHost>();

/** The editor the calling `Label` renders in, if any. Call it during component init. */
export function getLabelHost(): LabelHost | undefined {
	return hasContext() ? getContext() : undefined;
}

export { setContext as setLabelHost };
