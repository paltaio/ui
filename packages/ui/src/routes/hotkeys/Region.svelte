<!--
@component
A titled region of a gallery example with a hotkey scope on it, and a binding per entry of
`bindings` that calls `onFire` with the definition's id. A `run` that returns `false` passes the key
on. The children get the bindings, for `aria-keyshortcuts`. A region inside another has a fill in
place of its ring, and, outside forced colors, the focus ring while a control in it shows one.
With `bare` it is a plain section with no title, for a dialog's parts.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import {
		hotkey,
		hotkeyScope,
		type HotkeyBinding,
		type HotkeyDefinition,
		type HotkeyOptions
	} from '#lib';

	interface Binding {
		definition: HotkeyDefinition;
		run?: () => boolean | void;
		options?: HotkeyOptions;
	}

	let {
		title,
		bare = false,
		bindings,
		onFire,
		children
	}: {
		title: string;
		bare?: boolean;
		bindings: Binding[];
		onFire: (id: string) => void;
		children: Snippet<[bindings: HotkeyBinding[]]>;
	} = $props();

	const scope = hotkeyScope();
	// The bindings are made once; a new list needs a new region.
	const made = untrack(() => bindings).map(({ definition, run, options }) =>
		hotkey(
			definition,
			() => {
				if (run?.() === false) return false;
				onFire(definition.id);
			},
			options
		)
	);
</script>

<section class={bare ? undefined : 'region'} aria-label={title} {@attach scope.attach}>
	{#if !bare}
		<h3>{title}</h3>
	{/if}
	{@render children(made)}
</section>

<style>
	.region {
		display: grid;
		gap: var(--palta-space-2);
		align-content: start;
		min-inline-size: 0;
		padding: var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.region:focus-within {
		box-shadow: 0 0 0 1px var(--palta-color-border-strong);
	}

	:global(.region) .region {
		background-color: var(--palta-color-surface-base);
		box-shadow: none;
	}

	h3 {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
		font-weight: var(--palta-weight-medium);
	}

	/* Forced colors drop the ring, a box shadow, so the region takes an outline instead. */
	@media (forced-colors: active) {
		.region {
			outline: 1px solid CanvasText;
		}

		/* A region inside another draws no fill here, so it drops the inset the fill showed. */
		:global(.region) .region {
			padding: 0;
			background: none;
			outline: none;
		}
	}

	/* The scope that holds the focused control shows it, as the outer region's edge does. */
	:global(.region) .region:has(:global(:focus-visible)) {
		outline: var(--palta-focus-width) solid var(--palta-color-focus);
		outline-offset: var(--palta-focus-offset);
	}

	/* With no inset this outline would meet the control's own ring, so that ring shows alone. */
	@media (forced-colors: active) {
		:global(.region) .region:has(:global(:focus-visible)) {
			outline: none;
		}
	}
</style>
