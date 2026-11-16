<!--
@component
A data cell. Renders a `<td>`. Text stays on one line and ends in an ellipsis past the cell's
`max-inline-size`. With `actions` it holds the row's actions: the column fits its content, set at
the end edge, and in `Table.Body` with a mouse or trackpad the content shows only while the
pointer is over the row, a control in the row has keyboard focus, a control in the cell has
focus, or a menu opened from the cell is open. In a row created with `enter`, the content sits in a
`<div>` that clips it while the row grows.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLTdAttributes } from 'svelte/elements';
	import { rowEnters } from './table.svelte.js';
	import type { TableAlign } from './types.js';
	import './table.css';

	interface Props extends Omit<HTMLTdAttributes, 'class' | 'align'> {
		/** Defaults to `start`. `end` is for numbers. */
		align?: TableAlign;
		/** Holds the row's actions, in the column of a `Table.Head` with `actions`. */
		actions?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableCellElement | null;
	}

	let {
		align = 'start',
		actions = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const wrapped = rowEnters();
</script>

<td
	bind:this={ref}
	{...rest}
	class={['palta-table-cell', className]}
	data-slot="table-cell"
	data-align={align}
	data-actions={actions ? '' : undefined}
>
	{#if wrapped}
		<div class="palta-table-cell-content" data-slot="table-cell-content">
			{@render children?.()}
		</div>
	{:else}
		{@render children?.()}
	{/if}
</td>
