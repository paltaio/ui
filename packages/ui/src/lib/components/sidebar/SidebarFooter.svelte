<!--
@component
The bottom of the panel, below the part that scrolls, such as the signed-in user. Renders a `<div>`.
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
	class={['palta-sidebar-footer', className]}
	data-slot="sidebar-footer"
>
	{@render children?.()}
</div>
