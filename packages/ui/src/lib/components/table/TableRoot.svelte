<!--
@component
A `<table>` in a `ScrollArea` that scrolls it sideways when it is wider than its container, and
fades the edges with more columns beyond them. Attributes go to the `<table>`; give the container
a height or a `max-block-size` through `containerClass` to scroll the rows too. On the page the
table is a card unless `variant` is `plain`; in a flat card it is plain unless `variant` is
`card`; inside a box (a surface card, a dialog, a sheet, a popover, a hover card, a card table, a
callout, a tool call, a question or a bubble) it is always plain.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLTableAttributes } from 'svelte/elements';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { findFrame, inBox, setFrame } from '../../frame/frame.svelte.js';
	import { setTable, TableState } from './table.svelte.js';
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
		 * to `card` on the page and `plain` in a flat `Card.Root`. Inside a box, such as a surface
		 * `Card.Root`, `Dialog.Content` or `Popover.Content`, the table is `plain` whatever is set.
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

	const outer = findFrame();
	const frame = $derived(outer());
	const resolved = $derived(
		inBox(frame) ? 'plain' : (variant ?? (frame === 'section' ? 'plain' : 'card'))
	);
	// A card table is a box for what its cells hold; a plain one leaves them the frame around it.
	setFrame(() => (resolved === 'card' ? 'surface' : outer()));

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
