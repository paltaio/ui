<!--
@component
Rows after the data, such as totals. Renders a `<tfoot>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { findTable } from './table.svelte.js';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableSectionElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableSectionElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const table = findTable();
</script>

<tfoot
	bind:this={ref}
	role={table?.role('rowgroup')}
	{...rest}
	class={['palta-table-footer', className]}
	data-slot="table-footer"
>
	{@render children?.()}
</tfoot>
