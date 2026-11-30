import { createContext, onDestroy, untrack } from 'svelte';
import type { TableAlign, TableColumnType } from './types.js';

/** What `Table.Root` shares with its parts. */
export class TableState {
	/** Columns in the header: the sum of the spans of its `Table.Head`s. */
	columns = $state(0);
	#heads: { span: number }[] = [];
	#stack: () => boolean;

	constructor(stack: () => boolean) {
		this.#stack = stack;
	}

	/** Whether the table has `stack`, so its parts write their ARIA roles. */
	get stack() {
		return this.#stack();
	}

	/**
	 * Counts a head's span toward `columns` until `drop` takes it out. The count is summed from the
	 * heads counted, never read and changed: when `stack` changes, the whole header renders again,
	 * and a removed head's `onDestroy` reads `columns` as it was before the new heads counted, so
	 * subtracting from it drops their spans.
	 */
	count(span: number) {
		const head = { span };
		this.#heads.push(head);
		this.#sum();
		return head;
	}

	drop(head: { span: number }) {
		this.#heads.splice(this.#heads.indexOf(head), 1);
		this.#sum();
	}

	#sum() {
		let sum = 0;
		for (const head of this.#heads) sum += head.span;
		this.columns = sum;
	}

	/** `role` for a part of a `stack` table, or `undefined`. */
	role(role: string) {
		return this.stack ? role : undefined;
	}
}

/** What a `Table.Row` with a `detail` shares with its `Table.Expand`. */
export interface TableRowDetail {
	readonly expanded: boolean;
	/** Whether the detail row is in the DOM: open, or closing. */
	readonly shown: boolean;
	/** Id of the detail cell. */
	readonly detailId: string;
	toggle(): void;
}

const [getTable, setTable, hasTable] = createContext<TableState>();
const [, setHeader, inHeader] = createContext<true>();
const [getRowEnter, setRowEnter, hasRowEnter] = createContext<boolean>();
const [getRowDetail, setRowDetail, hasRowDetail] = createContext<TableRowDetail | null>();

export { setTable, setRowDetail };

/**
 * The detail of the nearest `Table.Row`, or `null` outside a row or in a row with no `detail`.
 * Call it during component initialization.
 */
export function findRowDetail(): TableRowDetail | null {
	return hasRowDetail() ? getRowDetail() : null;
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
	const head = untrack(() => table.count(span));
	onDestroy(() => table.drop(head));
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

/** The alignment a column type gives a head or cell without its own `align`. */
export function typeAlign(type: TableColumnType): TableAlign {
	return type === 'text' ? 'start' : 'end';
}
