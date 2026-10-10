<!--
@component
The submenu, with `role="menu"`, at the inline end of its trigger, or the other side when there is
no room. It renders where the menu around it renders.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { setLayer } from '../../overlay/layer.js';
	import { getMenu } from './dropdown-menu.svelte.js';
	import MenuPanel from './MenuPanel.svelte';

	type PanelProps = ComponentProps<typeof MenuPanel>;

	interface Props extends Omit<
		PanelProps,
		'menu' | 'part' | 'side' | 'align' | 'sideOffset' | 'duration' | 'easing' | 'to'
	> {
		/** Distance from the trigger in pixels. */
		sideOffset?: number;
		/**
		 * Milliseconds the submenu animates, opening and closing. Defaults to the menu duration to
		 * open and the fast duration to close. Reduced motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of the animations, opening and closing. Defaults to the enter easing to
		 * open and the standard easing to close.
		 */
		easing?: string;
	}

	let { sideOffset = 6, duration, easing, ref = $bindable(null), ...rest }: Props = $props();

	const menu = getMenu('DropdownMenu.SubContent');
	setLayer(menu.layer);
	if (!menu.parent) throw new Error('DropdownMenu.SubContent must be inside DropdownMenu.Sub');
</script>

<MenuPanel
	bind:ref
	{...rest}
	{menu}
	part="dropdown-menu-sub-content"
	side={menu.dir === 'rtl' ? 'left' : 'right'}
	align="start"
	{sideOffset}
	{duration}
	{easing}
	to={undefined}
/>
