<!--
@component
A row. Renders a `<tr>`. In `Table.Body` it fills on hover, and while `selected` it takes the
selected fill with a lit top and a ring. A body row created with `enter` grows in from no height
while its cells fade in. With `detail`, a `Table.Expand` in one of its cells opens a detail row
after it, one cell across every column, which grows from no height and shrinks back to none.
-->
<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import type { AnimationEventHandler, ClassValue, HTMLAttributes } from 'svelte/elements';
	import '../../motion/enter.css';
	import CollapsiblePanel from '../collapsible/CollapsiblePanel.svelte';
	import { findTable, setRowDetail, setRowEnter } from './table.svelte.js';
	import './table.css';

	interface Props extends Omit<HTMLAttributes<HTMLTableRowElement>, 'class' | 'aria-selected'> {
		/** Sets `aria-selected`. Leave it unset on rows that cannot be selected. */
		selected?: boolean;
		/**
		 * Read when the row is created. In `Table.Body` the row then grows from no height to its
		 * own while its cells fade in and settle, and the content after the table moves with it.
		 * A stacked row grows only where the browser can animate to an automatic height; elsewhere
		 * it shows at its full height while its cells fade in.
		 */
		enter?: boolean;
		/**
		 * Content of the detail row a `Table.Expand` in the row opens. Read when the row is
		 * created. The detail row is in the DOM only while it is open or closing, so page search
		 * does not find text in a closed one.
		 */
		detail?: Snippet;
		/** Bindable. Whether the detail is open; read only with `detail`. */
		expanded?: boolean;
		/** Called when the row's `Table.Expand` opens or closes the detail. */
		onExpandedChange?: (expanded: boolean) => void;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLTableRowElement | null;
	}

	let {
		selected,
		enter = false,
		detail,
		expanded = $bindable(false),
		onExpandedChange,
		class: className,
		children,
		ref = $bindable(null),
		onanimationend,
		...rest
	}: Props = $props();

	const table = findTable();
	const enters = untrack(() => enter);
	setRowEnter(enters);

	/** Set from creation until the row's own animation ends. */
	let entering = $state(enters);

	const end: AnimationEventHandler<HTMLTableRowElement> = (event) => {
		onanimationend?.(event);
		if (
			event.target === event.currentTarget &&
			(event.animationName === 'palta-table-row-grow' ||
				event.animationName === 'palta-table-item-grow' ||
				event.animationName === 'palta-enter-still')
		)
			entering = false;
	};

	const uid = $props.id();
	const detailId = `palta-table-detail-${uid}`;
	/** Cleared once the row has rendered, so a detail open from the start shows without growing. */
	let initial = true;
	onMount(() => {
		initial = false;
	});

	/**
	 * Set when `expanded` turns false after the first render, and cleared when the panel's close
	 * ends, so the detail row stays while it closes.
	 */
	let closing = $derived(!expanded && !initial);
	const shown = $derived(expanded || closing);

	// Read through a function: `initial` is a plain flag, read once as a detail mounts.
	const appears = () => !initial;

	function toggle() {
		const next = !expanded;
		expanded = next;
		onExpandedChange?.(next);
	}

	setRowDetail(
		untrack(() => detail)
			? {
					get expanded() {
						return expanded;
					},
					get shown() {
						return shown;
					},
					detailId,
					toggle
				}
			: null
	);
</script>

<tr
	bind:this={ref}
	role={table?.role('row')}
	{...rest}
	class={['palta-table-row', className]}
	data-slot="table-row"
	data-entering={entering ? '' : undefined}
	aria-selected={selected}
	onanimationend={end}
>
	{@render children?.()}
</tr>
{#if detail && shown}
	<tr
		class="palta-table-detail"
		data-slot="table-detail"
		data-state={expanded ? 'open' : 'closed'}
		role={table?.role('row')}
	>
		<td
			class="palta-table-detail-cell"
			id={detailId}
			colspan={table?.columns || undefined}
			role={table?.role('cell')}
		>
			<CollapsiblePanel
				open={expanded}
				hiddenUntilFound={false}
				appear={appears()}
				onClosed={() => (closing = false)}
			>
				<div class="palta-table-detail-content" data-slot="table-detail-content">
					{@render detail()}
				</div>
			</CollapsiblePanel>
		</td>
	</tr>
{/if}
