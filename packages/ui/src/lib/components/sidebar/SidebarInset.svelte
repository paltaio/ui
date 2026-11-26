<!--
@component
The page beside the panel. Put it in `Sidebar.Root` after `Sidebar.Panel`. Renders a `<div>` that scrolls; put a `<main>` inside it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getSidebarRoot } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), id, ...rest }: Props = $props();

	const root = getSidebarRoot('Sidebar.Inset');

	const insetId = $derived(id ?? root.insetId);

	root.setInsetId(() => insetId);

	function register(node: HTMLDivElement) {
		root.insetNode = node;
		return () => {
			if (root.insetNode === node) root.insetNode = null;
		};
	}
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach register}
	id={insetId}
	class={['palta-sidebar-inset', className]}
	data-slot="sidebar-inset"
>
	{@render children?.()}
</div>
