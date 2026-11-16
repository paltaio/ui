<!--
@component
The list of items, with `role="listbox"` while an item shows, multiselectable with `multiple`.
While open it renders at the end of `to`, the dialog it is in, or `document.body`, placed next to
the field, at least as wide as it (exactly as wide with `multiple`), and kept in view.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { place, portal, presence } from '../../overlay/floating.svelte.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import { setLayer } from '../../overlay/layer.js';
	import { listName } from '../../overlay/list.js';
	import { getCombobox } from './combobox.svelte.js';
	import type { ComboboxAlign, ComboboxSide } from './types.js';
	import '../../overlay/list.css';
	import './combobox.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role' | 'dir'> {
		/** Preferred side of the field. Flips to the opposite side when there is no room. */
		side?: ComboboxSide;
		/** Alignment along the side. `start` and `end` follow the direction of the root. */
		align?: ComboboxAlign;
		/** Distance from the field in pixels. */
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
		 * combobox is in, or `document.body`.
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

	const combobox = getCombobox('Combobox.Content');
	setLayer(combobox.layer);
	const host = getOverlayHost();

	let placed: { side: ComboboxSide; align: ComboboxAlign } | null = $state(null);
	/**
	 * Where the list is in scrolling to the highlighted option once it opens: `pending` until it has
	 * been placed, `done` after, `closed` while it is closed.
	 */
	let reveal: 'closed' | 'pending' | 'done' = 'closed';

	function revealOnce() {
		if (reveal !== 'pending' || !placed) return;
		reveal = 'done';
		combobox.list.reveal(true);
	}

	// The highlight is placed once the open list is in the DOM, and again after the typed text or
	// the shown items change. The options are read from the DOM, in their order. The list scrolls to
	// it once it has its size: at its first placement, or at once when it was placed before, as when
	// it opens again during its exit. With `multiple`, the list also keeps the highlight in view as
	// the text a pick empties shows every item again.
	$effect(() => {
		if (!combobox.open || !combobox.contentNode) {
			reveal = 'closed';
			return;
		}
		void combobox.query;
		void combobox.shown.size;
		untrack(() => {
			combobox.list.sync();
			if (combobox.multiple) combobox.list.reveal();
			if (reveal === 'closed') reveal = 'pending';
			revealOnce();
		});
	});

	const content = presence(() => combobox.open, 'palta-list-exit');

	// The list takes its name from what names the field, read each time the list mounts.
	const naming = $derived(
		content.present && combobox.inputNode ? listName(combobox.inputNode) : null
	);
	// A list with no item shown is not a listbox: it has no role and no name, and the status region
	// reads the Empty text.
	const listed = $derived(combobox.shown.size > 0);

	function position(node: HTMLElement) {
		const anchor = combobox.anchorNode;
		if (!anchor) return;
		const stop = place(node, anchor, {
			side,
			align,
			sideOffset,
			dir: combobox.dir,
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
		{@attach combobox.attachContent}
		id={combobox.contentId}
		role={listed ? 'listbox' : undefined}
		aria-multiselectable={listed && combobox.multiple ? 'true' : undefined}
		aria-labelledby={listed ? naming?.labelledBy : undefined}
		aria-label={listed ? naming?.label : undefined}
		dir={combobox.rootDir}
		inert={!combobox.open}
		class={['palta-list', 'palta-listbox', 'palta-combobox-content', className]}
		data-slot="combobox-content"
		data-size={combobox.inputSize()}
		data-multiple={combobox.multiple ? '' : undefined}
		data-state={combobox.open ? 'open' : 'closed'}
		data-side={placed?.side ?? side}
		data-align={placed?.align ?? align}
		style:--palta-floating-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-floating-easing={easing}
	>
		{@render children?.()}
	</div>
{/if}
