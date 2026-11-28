<!--
@component
The box an example renders in, with an optional note under it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Lowers the box from 36rem to 24rem or 15rem. */
		size?: 'short' | 'shorter';
		/** Bindable. The height of the box, in pixels. */
		height?: number;
		/** A line under the box. */
		note?: Snippet;
		children: Snippet;
	}

	let { size, height = $bindable(0), note, children }: Props = $props();
</script>

{#snippet box()}
	<div class={['frame', size]} data-ring bind:clientHeight={height}>
		{@render children()}
	</div>
{/snippet}

{#if note}
	<div class="stack">
		{@render box()}
		<p class="note">{@render note()}</p>
	</div>
{:else}
	{@render box()}
{/if}

<style>
	.frame {
		inline-size: 100%;
		block-size: 36rem;
		overflow: hidden;
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.frame.short {
		block-size: 24rem;
	}

	.frame.shorter {
		block-size: 15rem;
	}

	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.note {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-variant-numeric: tabular-nums;
	}
</style>
