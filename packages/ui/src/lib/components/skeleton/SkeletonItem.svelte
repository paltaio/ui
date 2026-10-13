<!--
@component
One placeholder shape, hidden from screen readers. Width and height come from `class` or `style`.
-->
<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getSkeleton } from './context.js';
	import type { SkeletonShape } from './types.js';
	import './skeleton.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLSpanElement>,
		'class' | 'children' | 'aria-hidden'
	> {
		/** Defaults to `text`. */
		shape?: SkeletonShape;
		/** Lines of a `text` item, the last one shorter. Defaults to 1. */
		lines?: number;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let {
		shape = 'text',
		lines = 1,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const skeleton = getSkeleton('Skeleton.Item');
	const count = $derived(shape === 'text' ? Math.max(1, Math.floor(lines)) : 1);

	/**
	 * Starts the pulse at the Root's mount, so every item pulses in phase and stops at the same
	 * time, including items added later. The start time of the CSS animation is set from script:
	 * CSS alone starts each item's pulse when the item mounts, so items added later would pulse out
	 * of step.
	 */
	const sync: Attachment<HTMLElement> = (node) => {
		const start = skeleton.start();
		if (start === null) return;
		for (const animation of node.getAnimations()) {
			if (animation instanceof CSSAnimation && animation.animationName === 'palta-skeleton-pulse') {
				animation.startTime = start;
			}
		}
	};
</script>

<span
	bind:this={ref}
	{...rest}
	{@attach sync}
	class={['palta-skeleton-item', className]}
	data-slot="skeleton-item"
	data-shape={shape}
	data-lines={count > 1 ? count : undefined}
	aria-hidden="true"
>
	{#if count > 1}
		{#each { length: count }, index (index)}
			<span class="palta-skeleton-line" data-slot="skeleton-line"></span>
		{/each}
	{/if}
</span>
