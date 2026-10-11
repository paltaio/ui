<!--
@component
A list the user reorders by dragging a row's `SortableList.Handle`, by the keys on the handle, or
through `move` from the app's own controls. Renders a `<ul>` with one `<li>` per item, keyed so each
row keeps its elements across reorders, and a live region that announces each move.
-->
<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { reordered, setSortableList, SortableListState } from './sortable-list.svelte.js';
	import SortableListItem from './SortableListItem.svelte';
	import type { SortableListItemContext, SortableListMove } from './types.js';
	import './sortable-list.css';

	/** A list needs a name: a label, or the id of an element that names it. */
	type Name =
		| { label: string; 'aria-labelledby'?: undefined }
		| { label?: undefined; 'aria-labelledby': string };

	type Props = Omit<
		HTMLAttributes<HTMLUListElement>,
		'class' | 'children' | 'role' | 'aria-label' | 'aria-labelledby'
	> &
		Name & {
			/** Bindable. The items in order. A reorder replaces the array and leaves the old one as it was. */
			items: T[];
			/** A string unique to each item. */
			// eslint-disable-next-line svelte/require-event-prefix -- reads a value, not an event callback
			key: (item: T) => string;
			/**
			 * Called when a drag, the keys, or `move` reorders the items, with the new array and the old
			 * and new index of the moved item.
			 */
			onReorder?: (items: T[], move: SortableListMove) => void;
			/** Disables the handles, and every way of reordering. */
			disabled?: boolean;
			/** One row: the item, with its position, whether it is held or dragged, and `move`. */
			item: Snippet<[T, SortableListItemContext]>;
			class?: ClassValue;
			ref?: HTMLUListElement | null;
		};

	let {
		items = $bindable(),
		key,
		onReorder,
		disabled = false,
		item,
		label,
		'aria-labelledby': labelledBy,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const config = getConfig();
	const keys = $derived(items.map((entry) => key(entry)));
	const list = new SortableListState(`palta-sortable-list-${uid}`, {
		get keys() {
			return keys;
		},
		get disabled() {
			return disabled;
		},
		get messages() {
			return config.messages;
		},
		get locale() {
			return config.locale;
		},
		reorder(from, to) {
			const next = reordered(items, from, to);
			items = next;
			onReorder?.(next, { from, to });
		}
	});
	setSortableList(list);

	/** The items and their keys in the order they show, the held item where the keyboard holds it. */
	const shown = $derived.by(() => {
		const rows = items.map((entry, index) => ({ entry, itemKey: keys[index] }));
		return list.preview ? reordered(rows, list.preview.from, list.preview.to) : rows;
	});
</script>

<!-- Safari drops the list role of a list without markers unless the role is set. -->
<ul
	bind:this={ref}
	{...rest}
	{@attach list.attach}
	role="list"
	aria-label={label}
	aria-labelledby={labelledBy}
	class={['palta-sortable-list', className]}
	data-slot="sortable-list"
	data-dragging={list.drag ? '' : undefined}
	data-disabled={disabled ? '' : undefined}
	style:--palta-sortable-list-slot={list.drag ? `${list.drag.slot}px` : undefined}
	style:--palta-sortable-list-slot-size={list.drag ? `${list.drag.size}px` : undefined}
>
	{#each shown as { entry, itemKey }, index (itemKey)}
		<SortableListItem {itemKey} {index}>
			{@render item(entry, {
				index,
				dragging: list.dragging(itemKey),
				move: (to) => list.move(itemKey, to)
			})}
		</SortableListItem>
	{/each}
</ul>
<div id={list.instructionsId} hidden data-slot="sortable-list-instructions">
	{config.messages.reorderInstructions}
</div>
<div role="status" class="palta-sortable-list-status" data-slot="sortable-list-status">
	{list.status}
</div>
