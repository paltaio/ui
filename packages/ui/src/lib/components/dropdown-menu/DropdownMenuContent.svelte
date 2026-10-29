<!--
@component
The menu, with `role="menu"`. While open or closing it renders at the end of `to`, the dialog it
is in, or `document.body`, placed next to the trigger and kept in view.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { setLayer } from '../../overlay/layer.js';
	import { getMenu } from './dropdown-menu.svelte.js';
	import MenuPanel from './MenuPanel.svelte';
	import type { DropdownMenuAlign, DropdownMenuSide } from './types.js';

	type PanelProps = ComponentProps<typeof MenuPanel>;

	interface Props extends Omit<
		PanelProps,
		'menu' | 'part' | 'side' | 'align' | 'sideOffset' | 'duration' | 'easing' | 'to'
	> {
		/** Preferred side of the trigger. Flips to the opposite side when there is no room. */
		side?: DropdownMenuSide;
		/** Alignment along the side. `start` and `end` follow the `Config` direction. */
		align?: DropdownMenuAlign;
		/** Distance from the trigger in pixels. */
		sideOffset?: number;
		/**
		 * Milliseconds the menu animates, opening and closing. Defaults to the menu duration to open
		 * and the fast duration to close. Reduced motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of the animations, opening and closing. Defaults to the enter easing to
		 * open and the standard easing to close.
		 */
		easing?: string;
		/**
		 * Where the content renders: an element, or a selector for one. Defaults to the open dialog the
		 * menu is in, or `document.body`.
		 */
		to?: HTMLElement | string;
	}

	let {
		side = 'bottom',
		align = 'start',
		sideOffset = 4,
		duration,
		easing,
		to,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const menu = getMenu('DropdownMenu.Content');
	setLayer(menu.layer);
</script>

<MenuPanel
	bind:ref
	{...rest}
	{menu}
	part="dropdown-menu-content"
	{side}
	{align}
	{sideOffset}
	{duration}
	{easing}
	{to}
/>
