<!--
@component
A list of rows. Renders a `<ul>` of `Sidebar.Item`s, which is one Tab stop: the row focused last,
else the active row, else the first row is in the tab order, and Up, Down, Home and End move
between rows. A row's `Sidebar.Action` is in the tab order only while focus is in that row.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { menuRoving, setSidebarMenu } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLUListElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLUListElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const roving = menuRoving();
	setSidebarMenu(roving);
</script>

<ul
	bind:this={ref}
	{...rest}
	{@attach roving.attach}
	class={['palta-sidebar-menu', className]}
	data-slot="sidebar-menu"
>
	{@render children?.()}
</ul>
