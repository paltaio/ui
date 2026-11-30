<!--
@component
A column header. Renders a `<th scope="col">`. With `onSort` the label is a button with a sort
indicator; `aria-sort` follows `sort` either way. With `actions` it heads a column of row actions:
the label names the column for screen readers and is hidden from view. In `Table.Header` it counts
toward the columns `Table.Empty`, detail rows and group headers span.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLThAttributes } from 'svelte/elements';
	import { iconChevup, iconDown, iconUpdown } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import { countColumn, findTable, typeAlign } from './table.svelte.js';
	import type { TableAlign, TableColumnType, TableSort } from './types.js';
	import './table.css';

	interface Props extends Omit<HTMLThAttributes, 'class' | 'align' | 'aria-sort'> {
		/** Defaults to `end` for `number`, `time` and `id` columns, and `start` for others. */
		align?: TableAlign;
		/**
		 * Sets the head's alignment and digits. Set the same `type` on each cell of the column, which
		 * the head does not reach.
		 */
		type?: TableColumnType;
		/**
		 * The least inline size of the column, a CSS length. The column keeps it when the table is
		 * squeezed, and the table scrolls sideways instead.
		 */
		minWidth?: string;
		/** Sets `aria-sort`. Leave it unset on columns that do not sort. */
		sort?: TableSort;
		/** Called when the user presses the header. Set `sort` to the order that follows. */
		onSort?: () => void;
		/** Heads a column of row actions. The column fits its content, set at the end edge. */
		actions?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableCellElement | null;
	}

	let {
		align,
		type = 'text',
		minWidth,
		sort,
		onSort,
		actions = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	countColumn(untrack(() => Number(rest.colspan) || 1));
	const table = findTable();

	const indicator = $derived(
		sort === 'ascending' ? iconChevup : sort === 'descending' ? iconDown : iconUpdown
	);
</script>

{#snippet label()}
	{#if actions}
		<span class="palta-table-actions-label">{@render children?.()}</span>
	{:else if onSort}
		<button type="button" class="palta-table-sort" data-slot="table-sort" onclick={() => onSort()}>
			<span class="palta-table-sort-label">{@render children?.()}</span>
			<Icon icon={indicator} />
		</button>
	{:else}
		{@render children?.()}
	{/if}
{/snippet}

<th
	bind:this={ref}
	scope="col"
	role={table?.role('columnheader')}
	{...rest}
	class={['palta-table-head', className]}
	data-slot="table-head"
	data-align={align ?? typeAlign(type)}
	data-type={type === 'text' ? undefined : type}
	data-actions={actions ? '' : undefined}
	aria-sort={sort}
>
	{#if minWidth === undefined}
		{@render label()}
	{:else}
		<span class="palta-table-head-floor" style:--palta-table-head-floor={minWidth}>
			{@render label()}
		</span>
	{/if}
</th>
