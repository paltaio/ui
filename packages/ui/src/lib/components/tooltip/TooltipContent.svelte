<!--
@component
The tooltip text, with `role="tooltip"`. While open or closing it renders at the end of `to`, the
dialog it is in, or `document.body`, placed next to the trigger and kept in view.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { place, portal, presence } from '../../overlay/floating.svelte.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import { getTooltipRoot, repeatsName } from './tooltip.svelte.js';
	import type { TooltipAlign, TooltipSide } from './types.js';
	import './tooltip.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role'> {
		/** Preferred side of the trigger. Flips to the opposite side when there is no room. */
		side?: TooltipSide;
		/** Alignment along the side. `start` and `end` follow the `Config` direction. */
		align?: TooltipAlign;
		/** Distance from the trigger in pixels. */
		sideOffset?: number;
		/**
		 * Where the content renders: an element, or a selector for one. Defaults to the open dialog the
		 * tooltip is in, or `document.body`.
		 */
		to?: HTMLElement | string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		side = 'top',
		align = 'center',
		sideOffset = 6,
		to,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getTooltipRoot('Tooltip.Content');
	const config = getConfig();
	const host = getOverlayHost();

	let placed: { side: TooltipSide; align: TooltipAlign } | null = $state(null);
	const content = presence(() => root.open, 'palta-tooltip-exit');

	function describe(node: HTMLElement) {
		const trigger = root.triggerNode;
		if (trigger) root.describesTrigger = !repeatsName(node, trigger);
		return () => {
			root.describesTrigger = true;
		};
	}

	function position(node: HTMLElement) {
		const trigger = root.triggerNode;
		if (!trigger) return;
		const stop = place(node, trigger, {
			side,
			align,
			sideOffset,
			dir: config.dir,
			onplace(placedSide, placedAlign) {
				placed = { side: placedSide, align: placedAlign };
			}
		});
		return () => {
			stop();
			placed = null;
		};
	}
</script>

{#if content.present}
	<div
		bind:this={ref}
		{...rest}
		{@attach portal(to, () => host?.())}
		{@attach position}
		{@attach content.attach}
		{@attach describe}
		{@attach root.attachContent}
		{@attach root.layer.attach}
		id={root.contentId}
		role="tooltip"
		class={['palta-tooltip-content', className]}
		data-slot="tooltip-content"
		data-state={root.open ? 'open' : 'closed'}
		data-side={placed?.side ?? side}
		data-align={placed?.align ?? align}
		style:--palta-tooltip-offset="{sideOffset}px"
	>
		{@render children?.()}
	</div>
{/if}
