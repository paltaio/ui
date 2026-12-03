<!--
@component
A data cell. Renders a `<td>`. Text stays on one line and ends in an ellipsis past the cell's
`max-inline-size`, or with `lines={2}` wraps and stops at two lines. With `actions` it holds the
row's actions: the column fits its content, set at the end edge, and in `Table.Body` with a mouse
or trackpad the content shows only while the pointer is over the row, a control in the row has
keyboard focus, a control in the cell has focus, or a menu opened from the cell is open. In a
stacked table it always shows. In a row created with `enter`, the content sits in a `<div>` that
clips it while the row grows.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLTdAttributes } from 'svelte/elements';
	import { findTable, rowEnters, typeAlign } from './table.svelte.js';
	import type { TableAlign, TableColumnType, TableStackRole } from './types.js';
	import './table.css';

	interface Props extends Omit<HTMLTdAttributes, 'class' | 'align'> {
		/** Defaults to `end` for `number`, `time` and `id` cells, and `start` for others. */
		align?: TableAlign;
		/** Sets the alignment and digits of the value, as `type` on the column's head does. */
		type?: TableColumnType;
		/**
		 * `2` lets the text wrap at word boundaries and stops it at two lines with an ellipsis; the
		 * row grows to fit. The full text stays in the cell for screen readers.
		 */
		lines?: 1 | 2;
		/**
		 * The cell's place when the table is stacked: `title` on the item's first line, `state`
		 * and the first two `fact`s on the line under it, and each `line`, and any later `fact`, on
		 * a line of its own. A cell with no role that holds no lone checkbox, no `Table.Expand` and
		 * no actions is hidden from view there, and stays in the accessibility tree.
		 */
		stack?: TableStackRole;
		/** Shown before the value of a `fact` or `line` cell while the table is stacked. */
		label?: string;
		/** Holds the row's actions, in the column of a `Table.Head` with `actions`. */
		actions?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableCellElement | null;
	}

	let {
		align,
		type = 'text',
		lines = 1,
		stack,
		label,
		actions = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const table = findTable();
	const enters = rowEnters();
	const labelled = $derived(
		table?.stack && label !== undefined && (stack === 'fact' || stack === 'line')
	);
</script>

{#snippet content()}
	{#if labelled}
		<span class="palta-table-cell-label" data-slot="table-cell-label" aria-hidden="true"
			>{label}</span
		>
	{/if}
	{#if lines === 2}
		<span class="palta-table-cell-lines">{@render children?.()}</span>
	{:else}
		{@render children?.()}
	{/if}
{/snippet}

<td
	bind:this={ref}
	role={table?.role('cell')}
	{...rest}
	class={['palta-table-cell', className]}
	data-slot="table-cell"
	data-align={align ?? typeAlign(type)}
	data-type={type === 'text' ? undefined : type}
	data-stack={stack}
	data-actions={actions ? '' : undefined}
>
	{#if enters}
		<div class="palta-table-cell-content" data-slot="table-cell-content">
			{@render content()}
		</div>
	{:else}
		{@render content()}
	{/if}
</td>
