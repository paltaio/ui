<!--
@component
The top of the panel, above the part that scrolls: a brand row, a switcher, a filter. Renders a `<div>`.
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

<div
	bind:this={ref}
	{...rest}
	class={['palta-sidebar-header', className]}
	data-slot="sidebar-header"
>
	{@render children?.()}
</div>
