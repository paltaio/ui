<!--
@component
A key cap: renders a `<kbd>` around the name of a key or a short combination.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './kbd.css';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<kbd bind:this={ref} {...rest} class={['palta-kbd', className]} data-slot="kbd">
	{@render children?.()}
</kbd>
