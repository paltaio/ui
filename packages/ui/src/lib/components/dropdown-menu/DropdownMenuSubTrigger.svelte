<!--
@component
The item that opens its `DropdownMenu.Sub`, with `role="menuitem"`, `aria-haspopup="menu"`, and a
chevron at the end. The pointer resting on it, a click, Enter, Space, and the arrow key toward the
inline end open the submenu.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import { getMenu, type ItemHandle } from './dropdown-menu.svelte.js';
	import ItemElement from './ItemElement.svelte';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'role' | 'id'> {
		disabled?: boolean;
		icon?: IconData;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let { disabled = false, ref = $bindable(null), ...rest }: Props = $props();

	const sub = getMenu('DropdownMenu.SubTrigger');
	if (!sub.parent) throw new Error('DropdownMenu.SubTrigger must be inside DropdownMenu.Sub');

	const handle: ItemHandle = {
		get disabled() {
			return disabled;
		},
		opensSub: true,
		select(source) {
			sub.show(source === 'pointer' ? 'none' : 'first');
		}
	};
	const attach = (node: HTMLElement) => sub.attachSubTrigger(node, handle);
</script>

<ItemElement
	bind:ref
	{...rest}
	id={sub.triggerId}
	role="menuitem"
	part="dropdown-menu-sub-trigger"
	aria-haspopup="menu"
	aria-expanded={sub.open ? 'true' : 'false'}
	aria-controls={sub.contentNode ? sub.contentId : undefined}
	data-state={sub.open ? 'open' : 'closed'}
	chevron
	{disabled}
	{attach}
/>
