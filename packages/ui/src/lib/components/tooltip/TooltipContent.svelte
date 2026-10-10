<!--
@component
The tooltip text, with `role="tooltip"`. While open it renders at the end of `to`, the dialog it is
in, or `document.body`, placed next to the trigger and kept in view.
-->
<script lang="ts">
	import {
		autoUpdate,
		computePosition,
		flip,
		limitShift,
		offset,
		platform,
		shift,
		size,
		type Placement
	} from '@floating-ui/dom';
	import { onMount, untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import { layoutReference } from '../../overlay/layout-reference.js';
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

	/** Space kept between the content and the edges of the viewport, in pixels. */
	const collisionPadding = 8;

	const root = getTooltipRoot('Tooltip.Content');
	const config = getConfig();
	const host = getOverlayHost();

	let mounted = $state(false);
	let phase: 'open' | 'closing' | 'closed' = $state('closed');
	let placed: { side: TooltipSide; align: TooltipAlign } | null = $state(null);
	const present = $derived(mounted && (root.open || phase !== 'closed'));

	onMount(() => {
		mounted = true;
	});

	// Stays mounted after closing until its exit transition ends. The phase is still `open` when the
	// tooltip closes, so the content is in the DOM when the closed state starts the transition.
	let exit = 0;
	$effect(() => {
		const open = root.open;
		untrack(() => {
			exit++;
			const node = ref;
			if (open || phase !== 'open' || !node) {
				phase = open ? 'open' : 'closed';
				return;
			}
			phase = 'closing';
			const current = exit;
			Promise.allSettled(node.getAnimations().map((animation) => animation.finished)).then(() => {
				if (current === exit) phase = 'closed';
			});
		});
	});

	function portal(node: HTMLElement) {
		const target =
			to === undefined ? host?.() : typeof to === 'string' ? document.querySelector(to) : to;
		(target ?? document.body).append(node);
		// An unmounting ancestor removes only the nodes still inside its own range.
		return () => node.remove();
	}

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
		// The trigger's box before transforms, so a pressed trigger's scale does not move the content.
		const reference = layoutReference(trigger);
		const placement = (align === 'center' ? side : `${side}-${align}`) as Placement;
		const rtl = config.dir === 'rtl';
		const middleware = [
			offset(sideOffset),
			flip({ padding: collisionPadding }),
			shift({ padding: collisionPadding, limiter: limitShift() }),
			size({
				padding: collisionPadding,
				apply({ availableWidth }) {
					node.style.setProperty('--palta-tooltip-available-width', `${availableWidth}px`);
				}
			})
		];
		let active = true;
		const stop = autoUpdate(reference, node, () => {
			computePosition(reference, node, {
				placement,
				middleware,
				platform: { ...platform, isRTL: () => rtl }
			}).then((result) => {
				if (!active) return;
				node.style.left = `${result.x}px`;
				node.style.top = `${result.y}px`;
				const [placedSide, placedAlign = 'center'] = result.placement.split('-');
				placed = { side: placedSide as TooltipSide, align: placedAlign as TooltipAlign };
			});
		});
		return () => {
			active = false;
			stop();
			placed = null;
		};
	}
</script>

{#if present}
	<div
		bind:this={ref}
		{...rest}
		{@attach portal}
		{@attach position}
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
	>
		{@render children?.()}
	</div>
{/if}
