<!--
@component
One row: a `Sidebar.Button`, and an optional `Sidebar.Action` beside it. Renders an `<li>`.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getSidebarMenu } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLLIElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLLIElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const menu = getSidebarMenu();

	function register(node: HTMLLIElement) {
		if (menu) return untrack(() => menu.register(node));
	}
</script>

<li
	bind:this={ref}
	{...rest}
	{@attach register}
	class={['palta-sidebar-item', className]}
	data-slot="sidebar-item"
>
	{@render children?.()}
</li>
