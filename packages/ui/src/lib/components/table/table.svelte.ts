import { createContext, onDestroy, untrack } from 'svelte';

/** What `Table.Root` shares with its parts. */
export class TableState {
	/** Columns in the header: the sum of the spans of its `Table.Head`s. */
	columns = $state(0);
}

const [getTable, setTable, hasTable] = createContext<TableState>();
const [, setHeader, inHeader] = createContext<true>();
const [getRowEnter, setRowEnter, hasRowEnter] = createContext<boolean>();

export { setTable };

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
