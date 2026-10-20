<!--
@component
Holds the open state of one menu and connects its `DropdownMenu.Trigger` and
`DropdownMenu.Content`. Renders no element. Through `bind:this`, `show(focus)` opens the menu with
focus on its first item, its last item, or the menu itself.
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
		/**
		 * Returns where focus goes when the menu closes with focus inside it, other than by Tab or a
		 * press outside. A press on the trigger of the open menu also leaves focus there. Returning
		 * nothing focuses the trigger.
		 */
		// eslint-disable-next-line svelte/require-event-prefix -- returns an element, not an event callback
		finalFocus?: () => HTMLElement | null | undefined;
		children?: Snippet;
	}

	let { open = $bindable(false), onOpenChange, finalFocus, children }: Props = $props();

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
		},
		finalFocus() {
			return finalFocus?.();
		}
	});
	setMenu(menu);

	$effect(() => {
		if (menu.open) return menu.listen();
	});

	export function show(focus: 'first' | 'last' | 'content') {
		menu.show(focus);
	}
</script>

{@render children?.()}
