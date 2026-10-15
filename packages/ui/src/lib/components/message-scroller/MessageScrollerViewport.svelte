<!--
@component
The scroll container of the transcript: a vertical `ScrollArea` that opens at the end and keeps
the end in view as messages arrive while it is there. Renders the `start` snippet above the
messages, and an empty end marker that CSS scroll anchoring holds while it is in view.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import ScrollArea from '../scroll-area/ScrollArea.svelte';
	import { getMessageScroller } from './message-scroller.svelte.js';
	import { keepPosition, scrollToEnd } from './position-keeper.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/** What comes before the oldest loaded message: a load control, a loading or error line. */
		start?: Snippet;
		/** The messages, oldest first. */
		children?: Snippet;
		/** Fades the content at each edge that has more content beyond it. */
		fade?: boolean;
		/**
		 * With a mouse, shows the scrollbar while the pointer is near it, also while following, and
		 * keeps that strip of the content clear (`ScrollArea`'s `reveal`).
		 */
		revealScrollbar?: boolean;
		/** Class of the `ScrollArea` root. */
		class?: ClassValue;
		/** Bindable. The `ScrollArea` root. */
		ref?: HTMLDivElement | null;
		/** Bindable. The element that scrolls. */
		viewportRef?: HTMLDivElement | null;
	}

	let {
		start,
		children,
		fade = false,
		revealScrollbar = true,
		class: className,
		ref = $bindable(null),
		viewportRef = $bindable(null),
		...rest
	}: Props = $props();

	const scroller = getMessageScroller('MessageScroller.Viewport');

	let column: HTMLDivElement | null = $state(null);
	let end: HTMLDivElement | null = $state(null);
	let startRegion: HTMLDivElement | null = $state(null);
	let messages: HTMLDivElement | null = $state(null);

	$effect(() => {
		if (!viewportRef || !startRegion || !messages || !end) return;
		return scroller.observe(viewportRef, startRegion, messages, end);
	});

	// A block scroller opens at its start, so the mount scrolls to the end once.
	$effect(() => {
		if (!viewportRef || !column || !messages) return;
		scrollToEnd(viewportRef);
		const keeper = keepPosition(viewportRef, column, messages, {
			// Without CSS scroll anchoring, as in Safari 26 and earlier, the keeper follows and holds by
			// script from the start.
			scripted: !CSS.supports('overflow-anchor', 'auto'),
			setGliding: (gliding) => (scroller.gliding = gliding)
		});
		const stopJumps = scroller.setJumps(keeper);
		return () => {
			stopJumps();
			keeper.stop();
		};
	});
</script>

<ScrollArea
	bind:ref
	bind:viewportRef
	{...rest}
	type="hover"
	label={scroller.label}
	{fade}
	reveal={revealScrollbar}
	data-following={scroller.atEnd ? '' : undefined}
	class={['palta-message-scroller-viewport', className]}
>
	<div bind:this={column} class="palta-message-scroller-column">
		<div
			bind:this={end}
			class="palta-message-scroller-end"
			data-slot="message-scroller-end"
			aria-hidden="true"
		></div>
		<div
			bind:this={startRegion}
			class="palta-message-scroller-start"
			data-slot="message-scroller-start"
		>
			{@render start?.()}
		</div>
		<div
			bind:this={messages}
			class="palta-message-scroller-messages"
			data-slot="message-scroller-messages"
		>
			{@render children?.()}
		</div>
	</div>
</ScrollArea>
