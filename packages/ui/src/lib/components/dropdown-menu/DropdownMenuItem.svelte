<!--
@component
One action in the menu, with `role="menuitem"`: a `<div>`, or an `<a>` when `href` is set and the
item is enabled. Choosing it calls `onSelect`, then closes the menu unless `onSelect` called
`event.preventDefault()`. With `href`, it also takes the attributes of a link, such as `download`,
`target` and `rel`; a disabled item renders without them.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import { getMenu, type ItemHandle } from './dropdown-menu.svelte.js';
	import ItemElement from './ItemElement.svelte';
	import type { AnchorOnly } from './types.js';

	interface BaseProps {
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
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	interface ActionProps
		extends BaseProps, Omit<HTMLAttributes<HTMLElement>, keyof BaseProps | 'role' | 'onselect'> {
		href?: undefined;
	}

	interface LinkProps
		extends
			BaseProps,
			Omit<HTMLAttributes<HTMLElement>, keyof BaseProps | 'role' | 'onselect'>,
			AnchorOnly {
		/** Makes the item a link while it is enabled. */
		href: string;
	}

	type PropKeys = keyof ActionProps | keyof LinkProps;

	/**
	 * Both branches map over the same keys, so `keyof` of the union is one key set. With two
	 * different key sets that each hold a `data-${string}` index signature, TypeScript expands
	 * their intersection past its union size limit (TS2590). Keys of the other branch take
	 * only `undefined`.
	 */
	type Branch<T> = { [K in PropKeys]?: K extends keyof T ? T[K] : undefined };

	let {
		onSelect,
		disabled = false,
		ref = $bindable(null),
		...rest
	}: Branch<ActionProps> | (Branch<LinkProps> & { href: string }) = $props();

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
