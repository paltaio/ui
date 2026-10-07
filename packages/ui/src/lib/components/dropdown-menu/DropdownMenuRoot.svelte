<!--
@component
Holds the open state of one menu and connects its `DropdownMenu.Trigger` and
`DropdownMenu.Content`. Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import { MenuState, setMenu } from './dropdown-menu.svelte.js';

	interface Props {
		/** Bindable. */
		open?: boolean;
		/** Called when the trigger, an item, Escape, Tab, or a press outside opens or closes the menu. */
		onOpenChange?: (open: boolean) => void;
		children?: Snippet;
	}

	let { open = $bindable(false), onOpenChange, children }: Props = $props();

	const uid = $props.id();
	const config = getConfig();
	const menu = new MenuState(`palta-dropdown-menu-${uid}`, null, {
		get open() {
			return open;
		},
		setOpen(value) {
			if (open === value) return;
			open = value;
			onOpenChange?.(value);
		},
		get dir() {
			return config.dir;
		}
	});
	setMenu(menu);

	$effect(() => {
		if (menu.open) return menu.listen();
	});
</script>

{@render children?.()}
