import { createContext } from 'svelte';

/** An item as the group sees it. */
export interface ToggleGroupEntry {
	readonly value: string;
	readonly disabled: boolean;
	readonly node: HTMLButtonElement | null;
}

/** What a `ToggleGroup.Root` hands to its items. */
export interface ToggleGroupContext {
	readonly disabled: boolean;
	/** The value of the item that is the group's Tab stop, or `undefined` before any item mounts. */
	readonly stop: string | undefined;
	pressed(value: string): boolean;
	/** Adds an item to the group and returns the function that takes it out. */
	register(entry: ToggleGroupEntry): () => void;
	/**
	 * Switches the item of `value` on or off for the user, or presses it in a single group, and
	 * makes it the Tab stop.
	 */
	toggle(value: string): void;
}

const [getContext, setContext] = createContext<ToggleGroupContext>();

export { setContext as setToggleGroup };

export function getToggleGroup(component: string): ToggleGroupContext {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside ToggleGroup.Root`);
	}
}
