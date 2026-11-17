<!--
@component
A `<table>` in a `ScrollArea` that scrolls it sideways when it is wider than its container, and
fades the edges with more columns beyond them. Attributes go to the `<table>`; give the container
a height or a `max-block-size` through `containerClass` to scroll the rows too. The table is a
card on its own surface, or plain inside a dialog, a sheet or a popover, unless `variant` is set.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLTableAttributes } from 'svelte/elements';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { findTableVariant, setTable, TableState } from './table.svelte.js';
	import type { TableDensity, TableVariant } from './types.js';
	import './table.css';

	interface Props extends Omit<HTMLTableAttributes, 'class'> {
		/**
		 * Defaults to `comfortable`. On a coarse pointer, body rows of either density are never
		 * shorter than `--palta-row-h`.
		 */
		density?: TableDensity;
		/** Keeps the header at the top of the container while the rows scroll under it. */
		stickyHeader?: boolean;
		/**
		 * `card` gives the table its own surface; `plain` lays it on the surface around it. Defaults
		 * to `plain` inside `Dialog.Content`, `Popover.Content` and a surface `Card.Root`, and `card`
		 * everywhere else.
		 */
		variant?: TableVariant;
		class?: ClassValue;
		/**
		 * Class of the scroll container. `--palta-table-body-row-h` there is the height of a body row,
		 * for sizing the container in rows.
		 */
		containerClass?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableElement | null;
	}

	let {
		density = 'comfortable',
		stickyHeader = false,
		variant,
		class: className,
		containerClass,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	setTable(new TableState());

	const surfaceVariant = findTableVariant();
	const resolved = $derived(variant ?? surfaceVariant() ?? 'card');

	const flag = (on: boolean) => (on ? '' : undefined);
</script>

<ScrollArea
	orientation="both"
	fade
	class={['palta-table-container', containerClass]}
	data-compact={flag(density === 'compact')}
	data-sticky-header={flag(stickyHeader)}
	data-variant={resolved}
>
	<table
		bind:this={ref}
		{...rest}
		class={['palta-table', className]}
		data-slot="table"
		data-compact={flag(density === 'compact')}
		data-sticky-header={flag(stickyHeader)}
		data-variant={resolved}
	>
		{@render children?.()}
	</table>
</ScrollArea>
