<!--
@component
A block of the card's content. A section after another section starts with a full-width rule.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { CardSectionPadding } from './types.js';
	import './card.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** `md` for text and fields, `list` for a `ListRowList`, `none` for `Card.Row`s and full-width content. */
		padding?: CardSectionPadding;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		padding = 'md',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-card-section', className]}
	data-slot="card-section"
	data-padding={padding}
>
	{@render children?.()}
</div>
