<!--
@component
A titled preview stage on a gallery page. Children are laid out in a wrapping row on a card,
starting at its top start. With `align="start"`, or when the child is a `.frame`, the stage has no
box of its own and the demo sits on the page.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		align?: 'center' | 'start';
		children: Snippet;
	}

	let { title, align = 'center', children }: Props = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id}>
	<h2 {id}>{title}</h2>
	<div class="stage" data-align={align}>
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
		padding: var(--palta-space-6);
		border: 1px solid var(--palta-color-border-panel);
		border-radius: 0.875rem;
		background-color: var(--palta-color-surface-card);
		box-shadow: var(--palta-shadow-card-drop);
	}

	.stage:is([data-align='start'], :has(> :global(.frame))) {
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
	}

	@media (width < 48rem) {
		.stage {
			padding-inline: var(--palta-space-4);
		}
	}

	/* Forced colors drop the box shadows that edge these demos, so the stage keeps its own edge. */
	@media (forced-colors: active) {
		.stage:is([data-align='start'], :has(> :global(.frame))) {
			padding: var(--palta-space-12) var(--palta-space-8);
			border: 1px solid var(--palta-color-border-default);
		}
	}

	@media (forced-colors: active) and (width < 48rem) {
		.stage:is([data-align='start'], :has(> :global(.frame))) {
			padding: var(--palta-space-6) var(--palta-space-4);
		}
	}
</style>
