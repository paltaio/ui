<!--
@component
The card, with `role="dialog"`. While open or closing it renders at the end of `to`, the dialog it
is in, or `document.body`, below the trigger at its start edge and kept in view. It is named by the
`aria-label` or `aria-labelledby` passed to it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { setFrame } from '../../frame/frame.svelte.js';
	import { place, portal, presence, type Align, type Side } from '../../overlay/floating.svelte.js';
	import { getOverlayHost } from '../../overlay/host.js';
	import { setLayer } from '../../overlay/layer.js';
	import { getHoverCard } from './hover-card.svelte.js';
	import type { HoverCardWidth } from './types.js';
	import '../../overlay/list.css';
	import './hover-card.css';

	/** The card is the trigger's description, not its name, so it needs a name of its own. */
	type Name =
		| { 'aria-label': string; 'aria-labelledby'?: string }
		| { 'aria-labelledby': string; 'aria-label'?: string };

	type Props = Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'id' | 'role' | 'tabindex' | 'aria-label' | 'aria-labelledby'
	> &
		Name & {
			/** The measure the card wraps at, 256px or 320px. Defaults to `narrow`. */
			width?: HoverCardWidth;
			/**
			 * Where the card renders: an element, or a selector for one. Defaults to the open dialog the
			 * card is in, or `document.body`.
			 */
			to?: HTMLElement | string;
			class?: ClassValue;
			children?: Snippet;
			ref?: HTMLDivElement | null;
		};

	let {
		width = 'narrow',
		to,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const card = getHoverCard('HoverCard.Content');
	setLayer(card.layer);
	setFrame(() => 'surface');
	const config = getConfig();
	const host = getOverlayHost();

	let placed: { side: Side; align: Align } | null = $state(null);
	const content = presence(() => card.open, 'palta-list-exit');

	function position(node: HTMLElement) {
		const trigger = card.triggerNode;
		if (!trigger) return;
		const stop = place(node, trigger, {
			side: 'bottom',
			align: 'start',
			sideOffset: 6,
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
		{@attach card.attachContent}
		id={card.contentId}
		role="dialog"
		tabindex="-1"
		inert={!card.open}
		class={['palta-list', 'palta-hover-card-content', className]}
		data-slot="hover-card-content"
		data-state={card.open ? 'open' : 'closed'}
		data-side={placed?.side ?? 'bottom'}
		data-align={placed?.align ?? 'start'}
		data-width={width}
	>
		{@render children?.()}
	</div>
{/if}
