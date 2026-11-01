<!--
@component
The card's title, a heading of `level`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { CardTitleLevel } from './types.js';
	import './card.css';

	interface Props extends Omit<HTMLAttributes<HTMLHeadingElement>, 'class'> {
		/** From the page outline: under a page's `h1` and a group's `h2`, a card title is `3`. */
		level: CardTitleLevel;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLHeadingElement | null;
	}

	let { level, class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<svelte:element
	this={`h${level}`}
	bind:this={ref}
	{...rest}
	class={['palta-card-title', className]}
	data-slot="card-title"
>
	{@render children?.()}
</svelte:element>
