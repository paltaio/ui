<!--
@component
The menu, with `role="menu"`. While open or closing it renders at the end of `to`, the dialog it
is in, or `document.body`, with its corner at the point the menu opened at, or below the focused
element for the keyboard, and kept in view.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { setLayer } from '../../overlay/layer.js';
	import { getMenu } from '../dropdown-menu/dropdown-menu.svelte.js';
	import MenuPanel from '../dropdown-menu/MenuPanel.svelte';

	type PanelProps = ComponentProps<typeof MenuPanel>;

	/** The area is not a button, so it cannot name the menu, and the menu needs its own name. */
	type Name =
		| { 'aria-label': string; 'aria-labelledby'?: string }
		| { 'aria-labelledby': string; 'aria-label'?: string };

	type Props = Omit<
		PanelProps,
		| 'menu'
		| 'part'
		| 'side'
		| 'align'
		| 'sideOffset'
		| 'alignOffset'
		| 'duration'
		| 'easing'
		| 'to'
		| 'aria-label'
		| 'aria-labelledby'
	> &
		Name & {
			/**
			 * Milliseconds the menu animates, opening and closing. Defaults to the menu duration to
			 * open and the fast duration to close. Reduced motion still makes it 0.
			 */
			duration?: number;
			/**
			 * CSS easing function of the animations, opening and closing. Defaults to the enter easing
			 * to open and the standard easing to close.
			 */
			easing?: string;
			/**
			 * Where the content renders: an element, or a selector for one. Defaults to the open dialog
			 * the menu is in, or `document.body`.
			 */
			to?: HTMLElement | string;
		};

	let { duration, easing, to, ref = $bindable(null), ...rest }: Props = $props();

	const menu = getMenu('ContextMenu.Content');
	setLayer(menu.layer);

	// 2px off a point on both axes, so the pointer is not over the first item. Below an element, as
	// a DropdownMenu sits below its trigger.
	const atPoint = $derived(menu.anchor !== null && !('nodeType' in menu.anchor));
</script>

<MenuPanel
	bind:ref
	{...rest}
	{menu}
	part="context-menu-content"
	side="bottom"
	align="start"
	sideOffset={atPoint ? 2 : 4}
	alignOffset={atPoint ? 2 : 0}
	{duration}
	{easing}
	{to}
/>
