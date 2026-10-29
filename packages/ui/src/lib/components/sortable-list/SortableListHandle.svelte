<!--
@component
The drag handle of a row, placed in the `item` snippet of `SortableList.Root`: a
`<button type="button">` with a grip icon. A pointer drags the row by it; with focus on it, Space or
Enter picks the item up, the arrow keys, Home, and End move it, Space or Enter drops it, and Escape
puts it back. While the keys hold the item, the grip turns into up and down arrows. With a `child`
snippet it renders nothing itself: spread the snippet's `props` onto a button of your own, such as
a `Button`, and put that element's attributes on it directly.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconGrip, iconUpdown } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import { getSortableItem, getSortableList } from './sortable-list.svelte.js';
	import type { SortableListHandleChildProps } from './types.js';
	import './sortable-list.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'class' | 'children' | 'disabled' | 'aria-label' | 'aria-disabled'
	> {
		/** The item's label, which names the handle and the announcements of its moves. */
		label: string;
		/**
		 * Keeps the row from being dragged by this handle or picked up with its keys. The handle
		 * stays focusable, and `move` from the item context still moves the row.
		 */
		disabled?: boolean;
		/**
		 * Renders the handle onto an element of your own. Other attributes then go unused, except
		 * `aria-describedby`, which is added after the instructions.
		 */
		child?: Snippet<[{ props: SortableListHandleChildProps }]>;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		label,
		disabled = false,
		child,
		class: className,
		ref = $bindable(null),
		type = 'button',
		'aria-describedby': describedBy,
		...rest
	}: Props = $props();

	const list = getSortableList('SortableList.Handle');
	const item = getSortableItem('SortableList.Handle');
	const config = getConfig();
	const attachmentKey = createAttachmentKey();
	function attach(node: HTMLElement) {
		ref = node;
		const detach = untrack(() =>
			list.attachHandle(
				item,
				node,
				() => label,
				() => disabled
			)
		);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const handleProps: SortableListHandleChildProps = $derived({
		'aria-label': config.messages.reorderItem.replace('{item}', () => label),
		'aria-describedby': [list.instructionsId, describedBy].filter(Boolean).join(' '),
		disabled: list.disabled,
		'aria-disabled': disabled ? 'true' : undefined,
		'data-state': list.dragging(item.key) ? 'dragging' : undefined,
		'data-disabled': list.disabled || disabled ? '' : undefined,
		'data-sortable-list-handle': '',
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: handleProps })}
{:else}
	<button
		{...rest}
		{...handleProps}
		{type}
		class={['palta-sortable-list-handle', className]}
		data-slot="sortable-list-handle"
	>
		<Icon icon={list.picked === item.key ? iconUpdown : iconGrip} />
	</button>
{/if}
