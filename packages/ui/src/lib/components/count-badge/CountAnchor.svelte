<!--
@component
Places a `CountBadge` or `CountDot` from `mark` on the top end corner of its child, an icon or an
icon button. The child keeps its size and place.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import './count-badge.css';

	interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
		/** The icon or icon button. */
		children: Snippet;
		/** A `CountBadge` or `CountDot`. */
		mark?: Snippet;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let { children, mark, class: className, ref = $bindable(null), ...rest }: Props = $props();
</script>

<span bind:this={ref} {...rest} class={['palta-count-anchor', className]} data-slot="count-anchor">
	{@render children()}
	{@render mark?.()}
</span>
