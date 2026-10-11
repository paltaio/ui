<!--
@component
One row of a `SortableList.Root`, as an `<li>`, with the context its `SortableList.Handle` reads.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { getSortableList, setSortableItem, type SortableRow } from './sortable-list.svelte.js';

	interface Props {
		itemKey: string;
		index: number;
		children: Snippet;
	}

	let { itemKey, index, children }: Props = $props();

	const list = getSortableList('SortableList.Item');
	const row: SortableRow = {
		get key() {
			return itemKey;
		},
		label: null
	};
	setSortableItem(row);

	const shift = $derived(list.shift(itemKey, index));

	// The each block is keyed by the item's key, so a row keeps its key for life.
	const attach = (node: HTMLLIElement) => untrack(() => list.addRow(row, node));
</script>

<li
	{@attach attach}
	class="palta-sortable-list-item"
	data-slot="sortable-list-item"
	data-lifted={list.lifted(itemKey) ? '' : undefined}
	data-dragging={list.drag?.key === itemKey ? '' : undefined}
	style:translate={shift ? `0 ${shift}px` : undefined}
>
	{@render children()}
</li>
