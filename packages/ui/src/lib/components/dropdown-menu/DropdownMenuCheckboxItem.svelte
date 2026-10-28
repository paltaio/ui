<!--
@component
An item that turns an option on and off, with `role="menuitemcheckbox"` and a check mark while
`checked`. Choosing it toggles `checked`, calls `onSelect`, and closes the menu unless `onSelect`
called `event.preventDefault()`. Space toggles it and keeps the menu open.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getMenu, type ItemHandle } from './dropdown-menu.svelte.js';
	import ItemElement from './ItemElement.svelte';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'role' | 'onselect'> {
		/** Bindable. */
		checked?: boolean;
		/** Called after `checked` changes. `event.preventDefault()` keeps the menu open. */
		onSelect?: (event: Event) => void;
		disabled?: boolean;
		/**
		 * Key names shown at the end, each as a `Kbd`; or a hotkey definition, whose keys in force
		 * show and go to `aria-keyshortcuts`.
		 */
		shortcut?: string | readonly string[] | HotkeyDefinition;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let {
		checked = $bindable(false),
		onSelect,
		disabled = false,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const menu = getMenu('DropdownMenu.CheckboxItem');

	const handle: ItemHandle = {
		get disabled() {
			return disabled;
		},
		opensSub: false,
		select(source) {
			checked = !checked;
			const event = new Event('select', { cancelable: true });
			onSelect?.(event);
			if (source !== 'space' && !event.defaultPrevented) menu.top.hide();
		}
	};
	const attach = (node: HTMLElement) => menu.attachItem(node, handle);
</script>

<ItemElement
	bind:ref
	{...rest}
	role="menuitemcheckbox"
	part="dropdown-menu-checkbox-item"
	aria-checked={checked ? 'true' : 'false'}
	data-state={checked ? 'checked' : 'unchecked'}
	indicator="checkbox"
	{checked}
	{disabled}
	{attach}
/>
