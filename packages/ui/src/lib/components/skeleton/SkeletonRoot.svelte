<!--
@component
One loading region: placeholder shapes in the layout of the content that replaces them. Screen
readers read only its visually hidden label. It shows after a delay, so a fast load never flashes.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { setSkeleton, SkeletonState } from './context.js';
	import './skeleton.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/** Text screen readers read for the region. Defaults to the `loading` message. */
		label?: string;
		class?: ClassValue;
		/** The items, and any layout around them. */
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { label, class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
	const text = $derived(label ?? config.messages.loading);

	const skeleton = new SkeletonState();
	setSkeleton(skeleton);
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach () => {
		skeleton.start();
	}}
	class={['palta-skeleton', className]}
	data-slot="skeleton"
>
	<span class="palta-skeleton-label" data-slot="skeleton-label">{text}</span>
	{@render children?.()}
</div>
