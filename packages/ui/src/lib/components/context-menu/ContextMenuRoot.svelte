<!--
@component
Holds the open state of one context menu and connects its `ContextMenu.Trigger` area and
`ContextMenu.Content`. Renders no element. While the menu is open nothing outside it scrolls by
wheel or touch.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import { lockScroll } from '../../overlay/scroll-lock.js';
	import { blockScroll } from './context-menu.svelte.js';
	import { MenuState, setMenu } from '../dropdown-menu/dropdown-menu.svelte.js';

	interface Props {
		/**
		 * Bindable. Reports whether the menu is open, and setting it to `false` closes it. Only the
		 * area opens it, since it needs a point or element to open at.
		 */
		open?: boolean;
		/** Called when the area, an item, Escape, Tab, or a press outside opens or closes the menu. */
		onOpenChange?: (open: boolean) => void;
		/**
		 * Returns where focus goes when the menu closes with focus inside it, other than by Tab or a
		 * press outside. Returning nothing focuses the element that had focus before the menu opened,
		 * or nothing when that was the page body.
		 */
		// eslint-disable-next-line svelte/require-event-prefix -- returns an element, not an event callback
		finalFocus?: () => HTMLElement | null | undefined;
		children?: Snippet;
	}

	let { open = $bindable(false), onOpenChange, finalFocus, children }: Props = $props();

	const uid = $props.id();
	const config = getConfig();
	const menu = new MenuState(`palta-context-menu-${uid}`, null, {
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

	// The root lock stops the page; the block stops scroll containers, which the lock does not reach.
	$effect(() => {
		if (!menu.open) return;
		const unlock = lockScroll();
		const unblock = blockScroll(menu.layer);
		return () => {
			unblock();
			unlock();
		};
	});
</script>

{@render children?.()}
