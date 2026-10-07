<!--
@component
One choice of a `DropdownMenu.RadioGroup`, with `role="menuitemradio"` and a dot while checked.
Choosing it checks it, calls `onSelect`, and closes the menu unless `onSelect` called
`event.preventDefault()`. Space checks it and keeps the menu open.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getMenu, getRadioGroup, type ItemHandle } from './dropdown-menu.svelte.js';
	import ItemElement from './ItemElement.svelte';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'role' | 'onselect'> {
		value: string;
		/** Called after the item is checked. `event.preventDefault()` keeps the menu open. */
		onSelect?: (event: Event) => void;
		disabled?: boolean;
		shortcut?: string | readonly string[];
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let { value, onSelect, disabled = false, ref = $bindable(null), ...rest }: Props = $props();

	const menu = getMenu('DropdownMenu.RadioItem');
	const radio = getRadioGroup('DropdownMenu.RadioItem');
	const checked = $derived(radio.value === value);

	const handle: ItemHandle = {
		get disabled() {
			return disabled;
		},
		opensSub: false,
		select(source) {
			radio.value = value;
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
	role="menuitemradio"
	part="dropdown-menu-radio-item"
	aria-checked={checked ? 'true' : 'false'}
	data-state={checked ? 'checked' : 'unchecked'}
	indicator="radio"
	{checked}
	{disabled}
	{attach}
/>
