import { createContext, onDestroy, untrack } from 'svelte';

/** What `Table.Root` shares with its parts. */
export class TableState {
	/** Columns in the header: the sum of the spans of its `Table.Head`s. */
	columns = $state(0);
}

const [getTable, setTable, hasTable] = createContext<TableState>();
const [, setHeader, inHeader] = createContext<true>();

export { setTable };

/** The state of the nearest `Table.Root`, if any. Call it during component initialization. */
export function findTable(): TableState | undefined {
	return hasTable() ? getTable() : undefined;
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
