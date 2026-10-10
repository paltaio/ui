<!--
@component
Rows after the data, such as totals. Renders a `<tfoot>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableSectionElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableSectionElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<tfoot bind:this={ref} {...rest} class={['palta-table-footer', className]} data-slot="table-footer">
	{@render children?.()}
</tfoot>
