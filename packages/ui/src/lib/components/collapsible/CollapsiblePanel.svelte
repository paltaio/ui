<!--
@component
The part of a collapsible that opens and closes with `open`, animating its height.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import './collapsible.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'hidden'> {
		open: boolean;
		/** Page search skips closed content. */
		disabled?: boolean;
		/**
		 * Called when page search finds text in the closed content, so the owner of `open` can open
		 * it. The open is instant.
		 */
		onFound?: () => void;
		/** Keeps closed content in the DOM, hidden until page search finds text in it. */
		hiddenUntilFound?: boolean;
		/** Milliseconds the height animates. Defaults to the panel duration. */
		duration?: number;
		/** CSS easing function of the height animation. Defaults to the standard easing. */
		easing?: string;
		/** Fades the content in and out as its height animates. */
		fade?: boolean;
		/** Read when the panel is created: content open from the start grows from no height. */
		appear?: boolean;
		/** Called when a close ends and the content hides. */
		onClosed?: () => void;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		open,
		disabled = false,
		onFound,
		hiddenUntilFound = true,
		duration,
		easing,
		fade = false,
		appear = false,
		onClosed,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	/** Set from a close until it ends, while the closed content still shows. */
	let closing = $state(false);
	/**
	 * Set while the content is open and done opening: open on the first render without `appear`,
	 * opened by page search, or at the end of an open. A close clears it.
	 */
	let settled = $state(untrack(() => open && !appear));
	/** Set while the height transition runs. */
	let animating = $state(false);

	const shown = $derived(open || closing);
	const present = $derived(hiddenUntilFound || shown);
	const hidden = $derived(shown ? undefined : hiddenUntilFound && !disabled ? 'until-found' : true);

	// A close keeps the content showing until it ends, and the next open animates.
	let wasOpen = untrack(() => open);
	$effect.pre(() => {
		const now = open;
		if (now === wasOpen) return;
		wasOpen = now;
		closing = !now;
		if (!now) settled = false;
	});

	/** Ends the open or close in progress: settles an open, hides a close. */
	function end() {
		animating = false;
		if (open) settled = true;
		else {
			closing = false;
			onClosed?.();
		}
	}

	const phases = ['palta-collapsible-open', 'palta-collapsible-close'];
	const height = (event: TransitionEvent, node: HTMLElement) =>
		event.target === node && event.propertyName === 'grid-template-rows';

	function attach(node: HTMLElement) {
		const stop = [
			// Fired by page search on a match inside `hidden="until-found"`, before it shows the content
			// and scrolls to the match. An animated height would move the match during that scroll, so
			// this open is instant.
			on(node, 'beforematch', () => {
				if (open || disabled) return;
				onFound?.();
				settled = open;
			}),
			on(node, 'transitionrun', (event) => {
				if (height(event, node)) animating = true;
			}),
			// A change ends with its height transition, which a reversal shortens.
			on(node, 'transitionend', (event) => {
				if (height(event, node)) end();
			}),
			// Where no height transition runs, at 0 ms or when the content shows from `display: none`
			// without `@starting-style`, the empty animation ends the change after the full duration.
			on(node, 'animationend', (event) => {
				if (event.target === node && phases.includes(event.animationName)) end();
			})
		];
		return () => {
			for (const off of stop) off();
		};
	}
</script>

{#if present}
	<div
		bind:this={ref}
		{...rest}
		{@attach attach}
		class={['palta-collapsible-content', fade && 'palta-collapsible-fade', className]}
		data-slot="collapsible-content"
		data-state={open ? 'open' : 'closed'}
		data-disabled={disabled ? '' : undefined}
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
