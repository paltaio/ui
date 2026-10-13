<!--
@component
The part that opens and closes, animating its height.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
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

	/** Set from a close until its animation ends, while the closed content still shows. */
	let closing = $state(false);
	/**
	 * Set while the content is open and done opening: open on the first render, opened by page
	 * search, or at the end of the open animation. A close clears it.
	 */
	let settled = $state(untrack(() => root.open));
	/** Set while the open or close animation runs. */
	let animating = $state(false);

	const shown = $derived(root.open || closing);
	const present = $derived(hiddenUntilFound || shown);
	const hidden = $derived(
		shown ? undefined : hiddenUntilFound && !root.disabled ? 'until-found' : true
	);

	// A close keeps the content showing until its animation ends, and the next open animates.
	let wasOpen = untrack(() => root.open);
	$effect.pre(() => {
		const open = root.open;
		if (open === wasOpen) return;
		wasOpen = open;
		closing = !open;
		if (!open) settled = false;
	});

	const phases = ['palta-collapsible-open', 'palta-collapsible-close'];

	function attach(node: HTMLElement) {
		root.contentMounted = true;
		const ours = (event: AnimationEvent) =>
			event.target === node && phases.includes(event.animationName);
		const stop = [
			// Fired by page search on a match inside `hidden="until-found"`, before it shows the content
			// and scrolls to the match. An animated height would move the match during that scroll, so
			// this open is instant.
			on(node, 'beforematch', () => {
				if (root.reveal()) settled = true;
			}),
			on(node, 'animationstart', (event) => {
				if (ours(event)) animating = true;
			}),
			// Settles an open, or ends a close, when its animation ends.
			on(node, 'animationend', (event) => {
				if (!ours(event)) return;
				animating = false;
				if (event.animationName === 'palta-collapsible-open') settled = root.open;
				else closing = false;
			})
		];
		return () => {
			for (const off of stop) off();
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
		data-animating={animating ? '' : undefined}
		data-settled={settled ? '' : undefined}
		{hidden}
		style:--palta-collapsible-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-collapsible-easing={easing}
	>
		<div class="palta-collapsible-inner" data-slot="collapsible-inner">
			{@render children?.()}
		</div>
	</div>
{/if}
