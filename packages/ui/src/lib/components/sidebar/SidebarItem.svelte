<!--
@component
One row: a `Sidebar.Button`, and an optional `Sidebar.Action` beside it. Renders an `<li>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLLIElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLLIElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<li bind:this={ref} {...rest} class={['palta-sidebar-item', className]} data-slot="sidebar-item">
	{@render children?.()}
</li>
