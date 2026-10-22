<!--
@component
The list of items, with `role="listbox"`. While open it renders at the end of `to`, the dialog it
is in, or `document.body`, placed next to the trigger, at least as wide as it, and kept in view.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { place, portal, presence } from '../../overlay/floating.svelte.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import { setLayer } from '../../overlay/layer.js';
	import { listName } from '../../overlay/list.js';
	import { getSelect } from './select.svelte.js';
	import type { SelectAlign, SelectSide } from './types.js';
	import '../../overlay/list.css';
	import './select.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role' | 'dir'> {
		/** Preferred side of the trigger. Flips to the opposite side when there is no room. */
		side?: SelectSide;
		/** Alignment along the side. `start` and `end` follow the direction of the root. */
		align?: SelectAlign;
		/** Distance from the trigger in pixels. */
		sideOffset?: number;
		/**
		 * Milliseconds the list animates, opening and closing. Defaults to the menu duration to open
		 * and the fast duration to close. Reduced motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of the animations, opening and closing. Defaults to the enter easing to
		 * open and the standard easing to close.
		 */
		easing?: string;
		/**
		 * Where the list renders: an element, or a selector for one. Defaults to the open dialog the
		 * select is in, or `document.body`.
		 */
		to?: HTMLElement | string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		side = 'bottom',
		align = 'start',
		sideOffset = 4,
		duration,
		easing,
		to,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const select = getSelect('Select.Content');
	setLayer(select.layer);
	const host = getOverlayHost();

	let placed: { side: SelectSide; align: SelectAlign } | null = $state(null);
	/**
	 * Where the list is in scrolling to the highlighted option once it opens: `pending` until it has
	 * been placed, `done` after, `closed` while it is closed.
	 */
	let reveal: 'closed' | 'pending' | 'done' = 'closed';

	function revealOnce() {
		if (reveal !== 'pending' || !placed) return;
		reveal = 'done';
		select.revealHighlighted();
	}

	// The option to start from is highlighted as soon as the open list is in the DOM, and scrolled
	// to once the list has its size: at its first placement, or at once when it was placed before,
	// as when it opens again during its exit.
	$effect(() => {
		if (!select.open || !select.contentNode) {
			reveal = 'closed';
			return;
		}
		untrack(() => {
			select.highlightOnOpen();
			reveal = 'pending';
			revealOnce();
		});
	});

	const content = presence(() => select.open, 'palta-list-exit');

	// The list takes its name from what names the trigger, read each time the list mounts.
	const naming = $derived(
		content.present && select.triggerNode ? listName(select.triggerNode) : null
	);

	function position(node: HTMLElement) {
		const trigger = select.triggerNode;
		if (!trigger) return;
		const stop = place(node, trigger, {
			side,
			align,
			sideOffset,
			dir: select.dir,
			onplace(placedSide, placedAlign) {
				placed = { side: placedSide, align: placedAlign };
				revealOnce();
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
		{@attach select.attachContent}
		id={select.contentId}
		role="listbox"
		aria-labelledby={naming?.labelledBy}
		aria-label={naming?.label}
		dir={select.rootDir}
		inert={!select.open}
		class={['palta-list', 'palta-listbox', 'palta-select-content', className]}
		data-slot="select-content"
		data-size={select.triggerSize()}
		data-state={select.open ? 'open' : 'closed'}
		data-side={placed?.side ?? side}
		data-align={placed?.align ?? align}
		style:--palta-floating-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-floating-easing={easing}
	>
		{@render children?.()}
	</div>
{/if}
