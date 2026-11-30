<!--
@component
A `<table>` in a `ScrollArea` that scrolls it sideways when it is wider than its container, and
fades the edges with more columns beyond them. Attributes go to the `<table>`; give the container
a height or a `max-block-size` through `containerClass` to scroll the rows too. On the page the
table is a card unless `variant` is `plain`; in a flat card it is plain unless `variant` is
`card`; inside a box (a surface card, a dialog, a sheet, a popover, a hover card, a card table, a
callout, a tool call, a question or a bubble) it is always plain. A plain table starts its text
`--palta-table-inset` in from the content edge of its container (0 unless a parent sets it), and
its rows reach `--palta-space-3` past the text on both sides. With `stack` the table sits in a
frame, and below 600px of frame each body row is laid out as an item: lines of cells placed by
their `stack` role.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLTableAttributes } from 'svelte/elements';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { findFrame, inBox, setFrame } from '../../frame/frame.svelte.js';
	import { setRowDetail, setTable, TableState } from './table.svelte.js';
	import type { TableDensity, TableStickyHeader, TableVariant, TableWidth } from './types.js';
	import './table.css';

	interface Props extends Omit<HTMLTableAttributes, 'class'> {
		/**
		 * Defaults to `comfortable`. On a coarse pointer, body rows of every density are never
		 * shorter than `--palta-row-h`.
		 */
		density?: TableDensity;
		/**
		 * Keeps the header at the top of the container while the rows scroll under it. `viewport`
		 * also bounds the container to the viewport, less `--palta-table-sticky-top`. Defaults to
		 * `true` on a card table and on a table inside a surface card, a dialog, a sheet, a popover, a
		 * hover card or a cell of a card table, whose fill the header takes, and `false` on any other
		 * plain table.
		 */
		stickyHeader?: TableStickyHeader;
		/**
		 * `card` gives the table its own surface; `plain` lays it on the surface around it. Defaults
		 * to `card` on the page and `plain` in a flat `Card.Root`. Inside a box, such as a surface
		 * `Card.Root`, `Dialog.Content` or `Popover.Content`, the table is `plain` whatever is set.
		 */
		variant?: TableVariant;
		/**
		 * `full`, the default, fills the container. `content` makes the table as wide as its content,
		 * never wider than the container, and a card as wide as its table.
		 */
		width?: TableWidth;
		/**
		 * Lays out each body row as an item below 600px of frame, the block around the table that
		 * fills its containing block. Cells take their place from their `stack` role.
		 */
		stack?: boolean;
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
		stickyHeader,
		variant,
		width = 'full',
		stack = false,
		class: className,
		containerClass,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	setTable(new TableState(() => stack));
	setRowDetail(null);

	const outer = findFrame();
	const frame = $derived(outer());
	const resolved = $derived(
		inBox(frame) ? 'plain' : (variant ?? (frame === 'section' ? 'plain' : 'card'))
	);
	// A card table is a box for what its cells hold; a plain one leaves them the frame around it.
	setFrame(() => (resolved === 'card' ? 'surface' : outer()));
	// On by default where the header's fill is known: a card's own fill, or the fill a surface
	// around the table sets.
	const sticky = $derived(stickyHeader ?? (resolved === 'card' || frame === 'surface'));

	const flag = (on: boolean) => (on ? '' : undefined);
	const stickyFlag = $derived(sticky === 'viewport' ? 'viewport' : flag(sticky));
</script>

{#snippet table()}
	<ScrollArea
		orientation="both"
		fade
		class={['palta-table-container', containerClass]}
		data-compact={flag(density === 'compact')}
		data-two-line={flag(density === 'two-line')}
		data-sticky-header={stickyFlag}
		data-variant={resolved}
		data-width={width}
		data-stack={flag(stack)}
	>
		<table
			bind:this={ref}
			{...rest}
			class={['palta-table', className]}
			data-slot="table"
			data-compact={flag(density === 'compact')}
			data-sticky-header={stickyFlag}
			data-variant={resolved}
			data-width={width}
			data-stack={flag(stack)}
			role={stack ? 'table' : rest.role}
		>
			{@render children?.()}
		</table>
	</ScrollArea>
{/snippet}

{#if stack}
	<div class="palta-table-frame" data-slot="table-frame">
		{@render table()}
	</div>
{:else}
	{@render table()}
{/if}
