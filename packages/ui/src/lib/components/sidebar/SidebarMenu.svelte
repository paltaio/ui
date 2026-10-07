<!--
@component
A list of rows. Renders a `<ul>` of `Sidebar.Item`s.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLUListElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLUListElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<ul bind:this={ref} {...rest} class={['palta-sidebar-menu', className]} data-slot="sidebar-menu">
	{@render children?.()}
</ul>
