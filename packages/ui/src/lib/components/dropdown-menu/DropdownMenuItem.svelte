<!--
@component
One action in the menu, with `role="menuitem"`: a `<div>`, or an `<a>` when `href` is set and the
item is enabled. Choosing it calls `onSelect`, then closes the menu unless `onSelect` called
`event.preventDefault()`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import { getMenu, type ItemHandle } from './dropdown-menu.svelte.js';
	import ItemElement from './ItemElement.svelte';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'role' | 'onselect'> {
		/** Called when the item is chosen. `event.preventDefault()` keeps the menu open. */
		onSelect?: (event: Event) => void;
		/** Skipped by focus and not chosen, but still shown. */
		disabled?: boolean;
		/** `danger` for an action that deletes or cannot be undone. */
		variant?: 'default' | 'danger';
		icon?: IconData;
		/**
		 * Key names shown at the end, each as a `Kbd`; or a hotkey definition, whose keys in force
		 * show and go to `aria-keyshortcuts`.
		 */
		shortcut?: string | readonly string[] | HotkeyDefinition;
		/** Makes the item a link while it is enabled. */
		href?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let { onSelect, disabled = false, ref = $bindable(null), ...rest }: Props = $props();

	const menu = getMenu('DropdownMenu.Item');

	const handle: ItemHandle = {
		get disabled() {
			return disabled;
		},
		opensSub: false,
		select() {
			const event = new Event('select', { cancelable: true });
			onSelect?.(event);
			if (!event.defaultPrevented) menu.top.hide();
		}
	};
	const attach = (node: HTMLElement) => menu.attachItem(node, handle);
</script>

<ItemElement bind:ref {...rest} role="menuitem" part="dropdown-menu-item" {disabled} {attach} />
