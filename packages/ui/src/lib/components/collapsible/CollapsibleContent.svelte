<!--
@component
The part that opens and closes, animating its height.
-->
<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getCollapsibleRoot } from './collapsible.svelte.js';
	import './collapsible.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'id' | 'hidden'> {
		/**
		 * Keeps closed content in the DOM, hidden until page search finds text in it. With `false`
		 * closed content is removed from the DOM, and state inside it resets on each open.
		 */
		hiddenUntilFound?: boolean;
		/**
		 * Milliseconds the height animates, opening and closing. Defaults to the panel duration.
		 * Reduced motion still makes it 0.
		 */
		duration?: number;
		/**
		 * CSS easing function of the height animation, opening and closing, such as
		 * `cubic-bezier(0.05, 0.7, 0.1, 1)`. Defaults to the standard easing.
		 */
		easing?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		hiddenUntilFound = true,
		duration,
		easing,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getCollapsibleRoot('Collapsible.Content');

	type Phase = 'open' | 'opening' | 'closing' | 'closed';

	// Content that starts open renders at its full height with no animation.
	let phase: Phase = $state(untrack(() => root.open) ? 'open' : 'closed');
	/** The height the content animates from, then to. Unset outside an animation. */
	let height = $state<string>();

	const shown = $derived(root.open || phase !== 'closed');
	const present = $derived(hiddenUntilFound || shown);
	const hidden = $derived(
		shown ? undefined : hiddenUntilFound && !root.disabled ? 'until-found' : true
	);

	let generation = 0;
	/** Set while an open from page search is applied, so it skips the height animation. */
	let instant = false;

	async function animate(open: boolean) {
		const current = ++generation;
		if (instant) {
			phase = open ? 'open' : 'closed';
			height = undefined;
			return;
		}
		const node = ref;
		// Mid-animation this is the animated height, so a reversal continues from where it is.
		const from = phase === 'closed' || !node ? 0 : parseFloat(getComputedStyle(node).height);
		phase = open ? 'opening' : 'closing';
		height = `${from}px`;
		await tick();
		const target = ref;
		if (current !== generation || !target) return;
		// Reading layout commits the start height, so the next change transitions from it.
		target.getBoundingClientRect();
		height = open ? `${target.scrollHeight}px` : '0px';
		await tick();
		await Promise.allSettled(target.getAnimations().map((animation) => animation.finished));
		if (current !== generation) return;
		phase = open ? 'open' : 'closed';
		height = undefined;
	}

	$effect(() => {
		const open = root.open;
		untrack(() => {
			const opening = phase === 'open' || phase === 'opening';
			if (open !== opening) animate(open);
		});
	});

	function attach(node: HTMLElement) {
		root.contentMounted = true;
		// Fired by page search on a match inside `hidden="until-found"`, before it shows the content
		// and scrolls to the match. An animated height would move the match during that scroll, so
		// this open is instant. The flag clears after the update, whether or not it was used.
		const stop = on(node, 'beforematch', async () => {
			if (!root.reveal()) return;
			instant = true;
			await tick();
			instant = false;
		});
		return () => {
			stop();
			root.contentMounted = false;
		};
	}
</script>

{#if present}
	<div
		bind:this={ref}
		{...rest}
		{@attach attach}
		id={root.contentId}
		class={['palta-collapsible-content', className]}
		data-slot="collapsible-content"
		data-state={root.open ? 'open' : 'closed'}
		data-disabled={root.disabled ? '' : undefined}
		data-animating={phase === 'opening' || phase === 'closing' ? '' : undefined}
		{hidden}
		style:--palta-collapsible-content-height={height}
		style:--palta-collapsible-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-collapsible-easing={easing}
	>
		{@render children?.()}
	</div>
{/if}
