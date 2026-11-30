<!--
@component
A group of rows under a header row, such as the events of one day. Renders a `<tbody>` whose first
row is one `<th scope="rowgroup">` across every column, with the label and the count. While the
table's header sticks, the group's header sticks under it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { findTable } from './table.svelte.js';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableSectionElement>, 'class'> {
		/** The group's name, such as a day or a pool. */
		label: string;
		/** Shown after the label, such as "12 runs". */
		count?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableSectionElement | null;
	}

	let {
		label,
		count,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const table = findTable();
</script>

<tbody
	bind:this={ref}
	role={table?.role('rowgroup')}
	{...rest}
	class={['palta-table-body', 'palta-table-group', className]}
	data-slot="table-group"
>
	<tr class="palta-table-group-header" data-slot="table-group-header" role={table?.role('row')}>
		<th
			class="palta-table-group-cell"
			scope="rowgroup"
			role="rowheader"
			colspan={table?.columns || undefined}
		>
			<span class="palta-table-group-label">{label}</span>
			{#if count !== undefined}
				<span class="palta-table-group-count">{count}</span>
			{/if}
		</th>
	</tr>
	{@render children?.()}
</tbody>
