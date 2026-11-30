<!--
@component
The rows of data. Renders a `<tbody>`.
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

<tbody
	bind:this={ref}
	role={table?.role('rowgroup')}
	{...rest}
	class={['palta-table-body', className]}
	data-slot="table-body"
>
	{@render children?.()}
</tbody>
