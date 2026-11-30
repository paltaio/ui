<!--
@component
A titled example on a gallery page: a section under a top rule, with its children in a wrapping
row that starts at the heading's start edge. The row draws nothing of its own. In forced colors a
`.frame` with `data-ring`, one that draws a ring, has a 1px outline in its place. A `.frame` with
`data-ring="sheet"` holds a Sidebar shell that turns into a sheet below 48rem, where its inset draws
no edge: there the frame draws the ring, and in forced colors the outline.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		children: Snippet;
	}

	let { title, children }: Props = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id}>
	<h2 {id}>{title}</h2>
	<div class="stage">
		{@render children()}
	</div>
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		padding-block-start: var(--palta-space-6);
		border-block-start: 1px solid var(--palta-color-border-rule);
	}

	h2 {
		margin: 0;
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-strong);
	}

	.stage {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3);
	}

	/* Below the sidebar breakpoint a shell's inset draws no edge, so its frame draws the ring. */
	@media (width < 48rem) {
		.stage :global(.frame[data-ring='sheet']) {
			border-radius: var(--palta-radius-lg);
			box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
		}
	}

	/*
	 * A frame marked `data-ring` draws a ring, a box shadow, which forced colors drop, so it takes an
	 * outline in its place, except while it shows a focus ring: its own, or that of the viewport of a
	 * ScrollArea with `fade`, which draws the ring on the frame. A shell frame does so only where it
	 * draws its ring.
	 */
	@media (forced-colors: active) {
		.stage
			:global(
				.frame[data-ring]:not(
						[data-ring='sheet'],
						:focus-visible,
						[data-fade]:has(> .palta-scroll-area-viewport:focus-visible)
					)
			) {
			outline: 1px solid CanvasText;
		}
	}

	@media (width < 48rem) and (forced-colors: active) {
		.stage :global(.frame[data-ring='sheet']:not(:focus-visible)) {
			outline: 1px solid CanvasText;
		}
	}
</style>
