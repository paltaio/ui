<!--
@component
A row for when there are no rows: one cell across every column of the header, with the children
centered in a column, such as a message and a button. Renders a `<tr>` in `Table.Body`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { findTable } from './table.svelte.js';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableRowElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableRowElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const table = findTable();
</script>

<tr
	bind:this={ref}
	role={table?.role('row')}
	{...rest}
	class={['palta-table-empty', className]}
	data-slot="table-empty"
>
	<td
		class="palta-table-empty-cell"
		colspan={table?.columns || undefined}
		role={table?.role('cell')}
	>
		<div class="palta-table-empty-content">
			{@render children?.()}
		</div>
	</td>
</tr>
