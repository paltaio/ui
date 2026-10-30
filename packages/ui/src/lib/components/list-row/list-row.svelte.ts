import { createContext } from 'svelte';
import { Roving } from '../../focus/roving.svelte.js';

export const rowSelector = '[data-slot="list-row"]';
export const targetSelector = '[data-slot="list-row-target"]';

/** Roving focus over the rows of a `ListRowList`. */
export function listRowRoving() {
	return new Roving({ row: rowSelector, target: targetSelector, stop: '[aria-current]' });
}

const [getContext, setListRowList, hasContext] = createContext<Roving | undefined>();

export { setListRowList };

/** The roving focus of the `ListRowList` the calling row is in, if any. */
export function getListRowList(): Roving | undefined {
	return hasContext() ? getContext() : undefined;
}
