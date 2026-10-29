<!--
@component
Renders the `role="tablist"` element around the triggers, with an indicator on the selected one.
A horizontal `line` list sits in a `ScrollArea` and scrolls sideways when its tabs do not fit.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { boxOf, Glide, type Box } from './glide.svelte.js';
	import { getTabs } from './tabs.svelte.js';
	import type { TabsVariant } from './types.js';
	import './tabs.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		variant?: TabsVariant;
		/** Tabs as tall as the `sm` or `md` control height. */
		size?: 'sm' | 'md';
		/**
		 * Milliseconds the indicator slides to a newly selected tab. Defaults to the quick duration. In
		 * `glide` it replaces the moderate duration as the base the pill and the slide scale from.
		 * Reduced motion still makes it 0.
		 */
		duration?: number;
		/** CSS easing function of the slide. Defaults to the standard easing. Not used by `glide`. */
		easing?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		variant = 'line',
		size = 'md',
		duration,
		easing,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getTabs('Tabs.List');
	const scrolls = $derived(
		variant === 'glide' || (variant === 'line' && root.orientation === 'horizontal')
	);

	/** The layout box of the selected trigger in the list. */
	let box: Box | null = $state(null);
	/** Set when the indicator jumps to `box` instead of sliding there. */
	let instant = $state(true);
	const glide = new Glide(root);

	function place(slide: boolean) {
		const node = root.selectedTrigger;
		instant = !slide;
		box = node && boxOf(node);
		if (variant === 'glide') glide.aim(box, slide);
	}

	// The box is layout, which exists only once the DOM has updated, so it is measured here rather
	// than derived.
	$effect(() => {
		const node = root.selectedTrigger;
		untrack(() => {
			if (node) root.reveal(node, box !== null);
			place(true);
		});
	});

	/**
	 * Moves the indicator at once when the list, a trigger, or the glide's track changes size: a
	 * resized container, a font that loads, or a label that changes. Bindings measure size only; the
	 * indicator also needs each trigger's offset in the list, so one observer watches all of them.
	 * The observer also reports each element once as it starts, and after that only an element whose
	 * size changed. A report that leaves the selected trigger's box and the track's size as they
	 * were is left alone, so it does not cut short a slide that has begun.
	 */
	function observe(list: HTMLElement) {
		const viewport = root.viewport;
		let first = true;
		const observer = new ResizeObserver((entries) => {
			const resized = !first && entries.some((entry) => entry.target === viewport);
			first = false;
			const node = root.selectedTrigger;
			const now = node && boxOf(node);
			const held =
				now !== null &&
				box !== null &&
				now.x === box.x &&
				now.y === box.y &&
				now.width === box.width &&
				now.height === box.height;
			if (held && !resized) return;
			place(false);
			// A slide under way goes on to the new middle; otherwise the track moves at once.
			if (variant === 'glide' && node) glide.center(node, glide.sliding);
		});
		observer.observe(list);
		if (viewport) observer.observe(viewport);
		for (const node of root.triggers) observer.observe(node);
		return () => observer.disconnect();
	}
</script>

{#snippet list()}
	<div
		bind:this={ref}
		{...rest}
		{@attach observe}
		{@attach variant === 'glide' && glide.attachList}
		role="tablist"
		aria-orientation={root.orientation === 'vertical' ? 'vertical' : undefined}
		class={['palta-tabs-list', className]}
		data-slot="tabs-list"
		data-variant={variant}
		data-size={size}
		data-orientation={root.orientation}
		style:--palta-tabs-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-tabs-easing={easing}
	>
		<span
			{@attach variant === 'glide' && glide.attachIndicator}
			class="palta-tabs-indicator"
			data-slot="tabs-indicator"
			data-instant={instant ? '' : undefined}
			data-moving={variant === 'glide' ? glide.moving : undefined}
			aria-hidden="true"
			hidden={box === null}
			style:--palta-tabs-indicator-x={box?.x}
			style:--palta-tabs-indicator-y={box?.y}
			style:--palta-tabs-indicator-width={box?.width}
			style:--palta-tabs-indicator-height={box?.height}
			style:--palta-tabs-pill-start={glide.pill?.start}
			style:--palta-tabs-pill-end={glide.pill?.end}
			style:--palta-tabs-start-easing={glide.easing.start}
			style:--palta-tabs-end-easing={glide.easing.end}
		></span>
		{@render children?.()}
	</div>
{/snippet}

{#if scrolls}
	<ScrollArea
		orientation={root.orientation}
		fade
		focusable={false}
		class={['palta-tabs-scroll', variant === 'glide' && 'palta-tabs-track']}
		viewportClass="palta-tabs-viewport"
		bind:viewportRef={root.viewport}
	>
		{@render list()}
	</ScrollArea>
{:else}
	{@render list()}
{/if}
