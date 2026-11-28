<!--
@component
A titled region of a gallery example with a hotkey scope on it, and a binding per entry of
`bindings` that calls `onFire` with the definition's id. A `run` that returns `false` passes the key
on. The children get the bindings, for `aria-keyshortcuts`.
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
		bindings,
		onFire,
		children
	}: {
		title: string;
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

<section class="region" aria-label={title} {@attach scope.attach}>
	<h3>{title}</h3>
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
	}
</style>
