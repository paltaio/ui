<!--
@component
The bordered box a panel example renders in. Its tabs root fills it, and a `.panel-header` inside
lays out the tab list and any buttons in one row over a divider.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Narrows the box and fits its height to the content. */
		narrow?: boolean;
		/** Fills the width it is given and fits its height to the content. */
		fill?: boolean;
		children: Snippet;
	}

	let { narrow = false, fill = false, children }: Props = $props();
</script>

<div class={['panel', narrow && 'narrow', fill && 'fill']}>
	{@render children()}
</div>

<style>
	.panel {
		inline-size: min(100%, calc(var(--palta-space-12) * 9));
		block-size: calc(var(--palta-space-12) * 6);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
		overflow: hidden;
	}

	.panel.narrow {
		inline-size: min(100%, calc(var(--palta-space-12) * 6));
		block-size: auto;
	}

	.panel.fill {
		inline-size: 100%;
		block-size: auto;
	}

	.panel > :global(.palta-tabs) {
		block-size: 100%;
	}

	.panel :global(.panel-header > .palta-tabs-bar) {
		flex: 1 1 0;
		min-inline-size: 0;
	}

	.panel :global(.panel-header) {
		display: flex;
		align-items: center;
		gap: var(--palta-space-1);
		padding-inline-end: var(--palta-space-1);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-default);
	}

	/* A panel's bottom corners are the panel's, so its ring nests in them. */
	.panel :global(.palta-tabs-content) {
		border-end-start-radius: var(--palta-radius-lg);
		border-end-end-radius: var(--palta-radius-lg);
	}

	/* A focused panel's ring takes the place of the divider above it. */
	.panel:has(:global(.palta-tabs-content:focus-visible)) :global(.panel-header) {
		box-shadow: none;
	}
</style>
