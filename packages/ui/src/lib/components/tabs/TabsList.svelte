<!--
@component
Renders the `role="tablist"` element around the triggers, with an indicator on the selected one.
A horizontal `line` list sits in a `ScrollArea` and scrolls sideways when its tabs do not fit. A
horizontal `line` or `glide` list sits in a bar that also holds its `end` content.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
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
		/**
		 * Content after the tabs, outside the tab list, such as a button that adds a tab. It follows
		 * the last tab, and stays at the end while the tabs scroll. Horizontal `line` and `glide` lists
		 * only.
		 */
		end?: Snippet;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		variant = 'line',
		size = 'md',
		duration,
		easing,
		end,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getTabs('Tabs.List');
	const config = getConfig();
	root.list = {
		get variant() {
			return variant;
		}
	};
	const horizontal = $derived(root.orientation === 'horizontal');
	const scrolls = $derived(variant === 'glide' || (variant === 'line' && horizontal));

	/** The layout box of the selected trigger in the list. */
	let box: Box | null = $state(null);
	/** Set when the indicator jumps to `box` instead of sliding there. */
	let instant = $state(true);
	const glide = new Glide(root);
	/** The trigger the indicator was last placed on. */
	let placed: HTMLElement | null = null;

	function place(slide: boolean) {
		const node = root.selectedTrigger;
		placed = node;
		instant = !slide;
		box = node && boxOf(node);
		if (variant === 'glide') glide.aim(box, slide);
	}

	// The box is layout, which exists only once the DOM has updated, so it is measured here rather
	// than derived.
	$effect(() => {
		const node = root.selectedTrigger;
		untrack(() => {
			// While `value` names a tab that has not registered, the indicator stays where it is, so it
			// slides from there once the tab registers.
			if (!node && placed?.isConnected) return;
			// From a tab that has closed there is nothing to slide from.
			const slide = placed === null || placed.isConnected;
			if (node) root.reveal(node, box !== null && slide);
			place(slide);
		});
	});

	if (DEV) {
		$effect(() => {
			if (end && !(horizontal && scrolls)) {
				root.warn('Tabs.List: end is for horizontal line and glide lists only');
			}
		});
	}

	/** The `closeTab` message around the selected tab's name, which is joined in by reference. */
	const closeName = $derived.by(() => {
		const [before, after] = config.messages.closeTab.split('{tab}');
		return { before: before.trim(), after: after?.trim() ?? '', joins: after !== undefined };
	});

	/**
	 * Moves the indicator at once and brings the selected tab into view, clear of the edge fade, when
	 * the list, a trigger, or the scroll area changes size: a resized container, a font that loads, or
	 * a label or a count that changes. Bindings measure size only; the indicator also needs each
	 * trigger's offset in the list, so one observer watches all of them. The observer also reports
	 * each element once as it starts, and after that only an element whose size changed. A report
	 * that leaves the selected trigger's box and the scroll area's size as they were is left alone, so
	 * it does not cut short a slide that has begun; the first report still brings the selected tab of
	 * a `line` list into view.
	 */
	function observe(list: HTMLElement) {
		const viewport = root.viewport;
		let first = true;
		const observer = new ResizeObserver((entries) => {
			const starting = first;
			first = false;
			const resized = !starting && entries.some((entry) => entry.target === viewport);
			const node = root.selectedTrigger;
			const now = node && boxOf(node);
			const held =
				now !== null &&
				box !== null &&
				now.x === box.x &&
				now.y === box.y &&
				now.width === box.width &&
				now.height === box.height;
			if (held && !resized) {
				// The first report carries the size at mount, which can differ from the size the
				// selection revealed the tab at.
				if (starting && node && variant !== 'glide') root.reveal(node, false);
				return;
			}
			place(false);
			// A glide row keeps a slide under way going to the new middle.
			if (node) root.reveal(node, variant === 'glide' && glide.sliding);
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

{#snippet tabs()}
	{#if scrolls}
		<ScrollArea
			orientation={root.orientation}
			fade
			focusable={false}
			focusScroll={false}
			class={['palta-tabs-scroll', variant === 'glide' && 'palta-tabs-track']}
			viewportClass="palta-tabs-viewport"
			bind:viewportRef={root.viewport}
		>
			{@render list()}
		</ScrollArea>
	{:else}
		{@render list()}
	{/if}
	<!--
		Outside the tab list, whose children can only be tabs. Tab skips it; a screen reader reaches
		it by swiping or in browse mode.
	-->
	{#if root.selectedCloses}
		<button
			bind:this={root.closeButton}
			type="button"
			id={root.closeButtonId}
			class="palta-tabs-close-button"
			data-slot="tabs-close-button"
			tabindex="-1"
			aria-labelledby={[
				closeName.before && `${root.closeButtonId}-before`,
				closeName.joins && root.selectedNameId,
				closeName.after && `${root.closeButtonId}-after`
			]
				.filter(Boolean)
				.join(' ')}
			onclick={() => root.closeSelected()}
		>
			{#if closeName.before}
				<span id="{root.closeButtonId}-before" hidden>{closeName.before}</span>
			{/if}
			{#if closeName.after}
				<span id="{root.closeButtonId}-after" hidden>{closeName.after}</span>
			{/if}
		</button>
	{/if}
{/snippet}

<!-- The bar is there with or without `end`, so setting `end` does not remount the tabs. -->
{#if horizontal && scrolls}
	<div
		class="palta-tabs-bar"
		data-slot="tabs-bar"
		data-variant={variant}
		data-end={end ? '' : undefined}
	>
		{@render tabs()}
		{#if end}
			<div bind:this={root.end} class="palta-tabs-end" data-slot="tabs-end">
				{@render end()}
			</div>
		{/if}
	</div>
{:else}
	{@render tabs()}
{/if}
