<!--
@component
A line or two under the card's title. Renders a `<p>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './card.css';

	interface Props extends Omit<HTMLAttributes<HTMLParagraphElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLParagraphElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<p
	bind:this={ref}
	{...rest}
	class={['palta-card-description', className]}
	data-slot="card-description"
>
	{@render children?.()}
</p>
