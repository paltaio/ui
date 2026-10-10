<!--
@component
The header rows. Renders a `<thead>`; its `Table.Head`s set the column count `Table.Empty` spans.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { markHeader } from './table.svelte.js';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableSectionElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableSectionElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	markHeader();
</script>

<thead bind:this={ref} {...rest} class={['palta-table-header', className]} data-slot="table-header">
	{@render children?.()}
</thead>
