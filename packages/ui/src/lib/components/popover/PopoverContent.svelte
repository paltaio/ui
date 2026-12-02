<!--
@component
The popover panel, with `role="dialog"`, or `role="listbox"` for a list its trigger drives. While
open or closing it renders at the end of `to`, the dialog it is in, or `document.body`, placed next
to the trigger and kept in view. It is named by `Popover.Title`, or else by the `aria-label` passed
to it.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { setFrame } from '../../frame/frame.svelte.js';
	import { place, portal, presence } from '../../overlay/floating.svelte.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import { setLayer } from '../../overlay/layer.js';
	import { getPopover } from './popover.svelte.js';
	import type { PopoverAlign, PopoverSide } from './types.js';
	import '../../overlay/list.css';
	import './popover.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'id' | 'role' | 'aria-labelledby' | 'aria-describedby'
	> {
		/** Preferred side of the trigger. Flips to the opposite side when there is no room. */
		side?: PopoverSide;
		/** Alignment along the side. `start` and `end` follow the `Config` direction. */
		align?: PopoverAlign;
		/** Distance from the trigger in pixels. */
		sideOffset?: number;
		/**
		 * Whether the open popover stays on the side it is on, with its edge at the trigger, while
		 * the trigger holds still: content that grows past the room on that side scrolls. A trigger
		 * that moves, such as in a scroll, lets it move to the side with room. With `false`, content
		 * that grows moves to the other side when it fits there.
		 */
		keepSide?: boolean;
		/**
		 * Milliseconds the popover animates, opening and closing. Defaults to the menu duration to
		 * open and the fast duration to close. Reduced motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of the animations, opening and closing. Defaults to the enter easing to
		 * open and the standard easing to close.
		 */
		easing?: string;
		/**
		 * Where the content renders: an element, or a selector for one. Defaults to the open dialog the
		 * popover is in, or `document.body`.
		 */
		to?: HTMLElement | string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
		/**
		 * The content's role. A listbox does not move focus when it opens; turned into a dialog while
		 * open, the content takes focus as it does on open.
		 */
		role?: 'dialog' | 'listbox';
	}

	let {
		side = 'bottom',
		align = 'start',
		sideOffset = 4,
		keepSide = true,
		duration,
		easing,
		to,
		class: className,
		children,
		ref = $bindable(null),
		role = 'dialog',
		...rest
	}: Props = $props();

	const popover = getPopover('Popover.Content');
	setLayer(popover.layer);
	setFrame(() => 'surface');
	const host = getOverlayHost();

	let placed: { side: PopoverSide; align: PopoverAlign } | null = $state(null);

	// Focus moves in once the dialog is open in the DOM, also when it opens again while closing and
	// when a listbox turns into a dialog.
	$effect(() => {
		if (popover.open && popover.contentNode && role === 'dialog') {
			untrack(() => popover.focusOnOpen());
		}
	});

	const content = presence(
		() => popover.open,
		'palta-list-exit',
		(node) => {
			// Closed from outside, through `open`: focus inside goes back to the trigger.
			if (node.contains(document.activeElement)) popover.triggerNode?.focus();
		}
	);

	function position(node: HTMLElement) {
		const trigger = popover.triggerNode;
		if (!trigger) return;
		const stop = place(node, trigger, {
			side,
			align,
			sideOffset,
			dir: popover.dir,
			fitContent: true,
			keepSide,
			glide: true,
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
		{@attach popover.attachContent}
		id={popover.contentId}
		{role}
		tabindex="-1"
		aria-labelledby={popover.titleMounted ? popover.titleId : undefined}
		aria-describedby={popover.descriptionMounted ? popover.descriptionId : undefined}
		inert={!popover.open}
		class={['palta-list', 'palta-popover-content', className]}
		data-slot="popover-content"
		data-state={popover.open ? 'open' : 'closed'}
		data-side={placed?.side ?? side}
		data-align={placed?.align ?? align}
		style:--palta-floating-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-floating-easing={easing}
	>
		{@render children?.()}
	</div>
{/if}
