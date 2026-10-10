<!--
@component
A `<table>` in a `ScrollArea` that scrolls it sideways when it is wider than its container, and
fades the edges with more columns beyond them. Attributes go to the `<table>`; give the container
a height or a `max-block-size` through `containerClass` to scroll the rows too.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLTableAttributes } from 'svelte/elements';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { setTable, TableState } from './table.svelte.js';
	import type { TableDensity } from './types.js';
	import './table.css';

	interface Props extends Omit<HTMLTableAttributes, 'class'> {
		/** Defaults to `comfortable`. On a coarse pointer, rows are never shorter than the density's. */
		density?: TableDensity;
		/** Keeps the header at the top of the container while the rows scroll under it. */
		stickyHeader?: boolean;
		class?: ClassValue;
		/** Class of the scroll container. */
		containerClass?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableElement | null;
	}

	let {
		density = 'comfortable',
		stickyHeader = false,
		class: className,
		containerClass,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	setTable(new TableState());

	const flag = (on: boolean) => (on ? '' : undefined);
</script>

<ScrollArea
	orientation="both"
	fade
	class={['palta-table-container', containerClass]}
	data-sticky-header={flag(stickyHeader)}
>
	<table
		bind:this={ref}
		{...rest}
		class={['palta-table', className]}
		data-slot="table"
		data-compact={flag(density === 'compact')}
		data-sticky-header={flag(stickyHeader)}
	>
		{@render children?.()}
	</table>
</ScrollArea>
