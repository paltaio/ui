import { createContext, onDestroy, untrack } from 'svelte';
import type { TableVariant } from './types.js';

/** What `Table.Root` shares with its parts. */
export class TableState {
	/** Columns in the header: the sum of the spans of its `Table.Head`s. */
	columns = $state(0);
}

const [getTable, setTable, hasTable] = createContext<TableState>();
const [, setHeader, inHeader] = createContext<true>();
const [getVariant, setVariant, hasVariant] = createContext<() => TableVariant | null>();
const [getRowEnter, setRowEnter, hasRowEnter] = createContext<boolean>();

export { setTable };

/**
 * Sets the variant of the tables inside a surface that frames them, such as a dialog, as a getter
 * the tables read whenever it changes; `null` leaves them their own default. A table's own
 * `variant` wins. Call it during component initialization. The surface also sets
 * `--palta-table-surface` to its fill in its CSS, for the sticky header of a plain table.
 */
export { setVariant as setTableVariant };

/**
 * The getter of the variant set by the nearest surface; it returns `null` without one. Call it
 * during component initialization.
 */
export function findTableVariant(): () => TableVariant | null {
	return hasVariant() ? getVariant() : () => null;
}

/** The state of the nearest `Table.Root`, or `null`. Call it during component initialization. */
export function findTable(): TableState | null {
	return hasTable() ? getTable() : null;
}

/** Marks the parts inside as header parts. Call it during component initialization. */
export function markHeader() {
	setHeader(true);
}

/**
 * Counts a header cell toward the columns of the table until the component is destroyed. Call it
 * during component initialization; outside a `Table.Header` it does nothing.
 *
 * The count is taken as the head initializes, so it is right in server-rendered markup too. A head
 * can initialize inside an `{#each}` or `{#if}` block of the header, where a tracked state write
 * throws; nothing in the header reads the count, so the write is untracked.
 */
export function countColumn(span: number) {
	const table = findTable();
	if (!table || !inHeader()) return;
	untrack(() => (table.columns += span));
	onDestroy(() => (table.columns -= span));
}

/**
 * Tells the cells of a row whether the row was created with `enter`. Call it during component
 * initialization.
 */
export { setRowEnter };

/**
 * Whether the row around a cell was created with `enter`; `false` outside a row. Call it during
 * component initialization.
 */
export function rowEnters(): boolean {
	return hasRowEnter() ? getRowEnter() : false;
}
