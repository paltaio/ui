<!--
@component
The list of suggestions for the open query: a listbox named by the `suggestions` message, placed
against the text typed after the trigger and kept in view. It renders while a query is open.
Focus stays in the editable, which points at the highlighted option.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { place, portal } from '../../overlay/floating.svelte.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import { getComposer } from './composer.svelte.js';
	import type { ComposerAlign, ComposerSide } from './types.js';
	import '../../overlay/list.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'role' | 'dir'> {
		/** Preferred side of the query text. Flips to the opposite side when there is no room. */
		side?: ComposerSide;
		/** Alignment along the side. `start` and `end` follow the direction. */
		align?: ComposerAlign;
		/** Distance from the query text in pixels. */
		sideOffset?: number;
		/**
		 * Where the list renders: an element, or a selector for one. Defaults to the open dialog the
		 * composer is in, or `document.body`.
		 */
		to?: HTMLElement | string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		side = 'top',
		align = 'start',
		sideOffset = 4,
		to,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const composer = getComposer('Composer.Picker');
	const host = getOverlayHost();

	let placed: { side: string; align: string } | null = $state(null);
	const listed = $derived(composer.items.size > 0);

	// The first enabled option is highlighted when the options change. They are known only once
	// they are in the DOM, in their DOM order.
	$effect(() => {
		if (!composer.pickerNode) return;
		for (const entry of composer.items.values()) entry.disabled();
		untrack(() => composer.syncHighlight());
	});

	function position(node: HTMLElement) {
		const anchor = composer.queryNode;
		if (!anchor) return;
		return untrack(() => {
			const stop = place(node, anchor, {
				side,
				align,
				sideOffset,
				dir: composer.dir,
				onplace(placedSide, placedAlign) {
					placed = { side: placedSide, align: placedAlign };
				}
			});
			return () => {
				stop();
				placed = null;
			};
		});
	}
</script>

{#if composer.match && children}
	<div
		bind:this={ref}
		{...rest}
		{@attach portal(to, () => host?.())}
		{@attach position}
		{@attach composer.attachPicker}
		id={composer.pickerId}
		role={listed ? 'listbox' : undefined}
		aria-label={listed ? composer.messages.suggestions : undefined}
		dir={composer.dir}
		class={['palta-list', 'palta-listbox', 'palta-composer-picker', className]}
		data-slot="composer-picker"
		data-size="md"
		data-side={placed?.side ?? side}
		data-align={placed?.align ?? align}
	>
		{@render children()}
	</div>
{/if}
