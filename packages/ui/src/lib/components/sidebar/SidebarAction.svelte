<!--
@component
A control at the end of a row, such as a menu button, beside `Sidebar.Button` in a `Sidebar.Item`.
It shows while the pointer is over the row, while the row or the control has focus, and while a
control inside has `aria-expanded="true"` or `data-state="open"`; on screens without hover, also
on the active row. Renders a `<div>`; put a small `Button` inside it.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getSidebarMenu } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const menu = getSidebarMenu();

	// Controls rendered while focus is outside the row leave the tab order too.
	function hold(node: HTMLDivElement) {
		void children;
		if (menu) untrack(() => menu.refresh(node));
	}
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach hold}
	class={['palta-sidebar-action', className]}
	data-slot="sidebar-action"
>
	{@render children?.()}
</div>
