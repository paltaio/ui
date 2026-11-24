<!--
@component
A scroll container with thin scrollbars drawn over its edge. Scrolling is the browser's own: wheel,
touch, `scrollIntoView`, and the keyboard once the viewport has focus. Give it a height, or a
`max-block-size`, and bind `viewportRef` to read or set the scroll position.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { ScrollAreaState } from './scroll-area.svelte.js';
	import type { ScrollAreaOrientation, ScrollAreaType } from './types.js';
	import './scroll-area.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		orientation?: ScrollAreaOrientation;
		/** When the scrollbars show. */
		type?: ScrollAreaType;
		/** Milliseconds the scrollbars stay after the pointer leaves or scrolling stops. */
		scrollHideDelay?: number;
		/** Names the viewport, which then is a `region` landmark. */
		label?: string;
		/** Fades the content at each edge that has more content beyond it. */
		fade?: boolean;
		/**
		 * With a mouse, shows a scrollbar while the pointer is within `--palta-scroll-area-reveal` of
		 * its edge, and keeps that strip of the content clear.
		 */
		reveal?: boolean;
		/**
		 * Puts the viewport in the tab order while its content overflows. Set `false` when the
		 * controls inside scroll it to themselves as they take focus.
		 */
		focusable?: boolean;
		/**
		 * Scrolls a control that takes keyboard focus fully into view, with room for its focus ring.
		 * Set `false` when the content moves its own focused items into view.
		 */
		focusScroll?: boolean;
		class?: ClassValue;
		/** Class of the viewport, for scroll snapping, `scroll-padding`, and other scroll styles. */
		viewportClass?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
		/** Bindable. The element that scrolls. */
		viewportRef?: HTMLDivElement | null;
	}

	let {
		orientation = 'vertical',
		type = 'hover',
		scrollHideDelay = 600,
		label,
		fade = false,
		reveal = false,
		focusable = true,
		focusScroll = true,
		class: className,
		viewportClass,
		children,
		ref = $bindable(null),
		viewportRef = $bindable(null),
		...rest
	}: Props = $props();

	const area = new ScrollAreaState({
		get type() {
			return type;
		},
		get focusScroll() {
			return focusScroll;
		}
	});

	const axes = $derived(
		orientation === 'both'
			? (['y', 'x'] as const)
			: orientation === 'horizontal'
				? (['x'] as const)
				: (['y'] as const)
	);

	const tabbable = $derived(focusable && axes.some((axis) => area.scrollbars[axis].overflows));

	const flag = (on: boolean) => (on ? '' : undefined);
</script>

<div
	bind:this={ref}
	data-slot="scroll-area"
	{...rest}
	{@attach area.attachRoot}
	class={['palta-scroll-area', className]}
	data-orientation={orientation}
	data-fade={flag(fade)}
	data-reveal={flag(reveal)}
	data-overflow-x-start={flag(area.scrollbars.x.before)}
	data-overflow-x-end={flag(area.scrollbars.x.after)}
	data-overflow-y-start={flag(area.scrollbars.y.before)}
	data-overflow-y-end={flag(area.scrollbars.y.after)}
>
	<!-- A tab stop while it overflows, so the keyboard can scroll it whatever the content holds.
	     Otherwise -1, which also stops browsers from making an overflowing scroller a tab stop. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		bind:this={viewportRef}
		{@attach area.attachViewport}
		class={['palta-scroll-area-viewport', viewportClass]}
		data-slot="scroll-area-viewport"
		role={label === undefined ? undefined : 'region'}
		aria-label={label}
		tabindex={tabbable ? 0 : -1}
	>
		<div
			{@attach area.attachContent}
			class="palta-scroll-area-content"
			data-slot="scroll-area-content"
		>
			{@render children?.()}
		</div>
	</div>
	{#each axes as axis (axis)}
		{const scrollbar = $derived(area.scrollbars[axis])}
		<div
			{@attach scrollbar.attachBar}
			class="palta-scroll-area-scrollbar"
			data-slot="scroll-area-scrollbar"
			data-orientation={axis === 'y' ? 'vertical' : 'horizontal'}
			data-state={area.visible(axis) ? 'visible' : 'hidden'}
			data-hovered={flag(scrollbar.hovered)}
			style:--palta-scroll-area-hide-delay="{scrollHideDelay}ms"
		>
			<div
				{@attach scrollbar.attachThumb}
				class="palta-scroll-area-thumb"
				data-slot="scroll-area-thumb"
			></div>
		</div>
	{/each}
</div>
