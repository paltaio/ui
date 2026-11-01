<!--
@component
The bottom of a card, under a full-width rule: its children in a wrapping row at the inline end.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './card.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<div bind:this={ref} {...rest} class={['palta-card-footer', className]} data-slot="card-footer">
	{@render children?.()}
</div>
