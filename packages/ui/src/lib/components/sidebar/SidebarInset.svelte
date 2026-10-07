<!--
@component
The page beside the panel. Put it in `Sidebar.Root` after `Sidebar.Panel`. Renders a `<div>` that scrolls; put a `<main>` inside it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<div bind:this={ref} {...rest} class={['palta-sidebar-inset', className]} data-slot="sidebar-inset">
	{@render children?.()}
</div>
