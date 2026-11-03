<!--
@component
A titled preview stage on a gallery page. Children are laid out in a wrapping row, centered in
a stage with a minimum height. With `align="start"` the stage is as tall as its children, which
start at its top: a demo that grows pushes the page down and stays where it is.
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
	}

	h2 {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-medium);
	}

	.stage {
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		align-items: center;
		justify-content: center;
		gap: var(--palta-space-3);
		padding: var(--palta-space-12) var(--palta-space-8);
		border: 1px solid var(--palta-color-border-default);
		border-radius: 0.875rem;
	}

	.stage[data-align='center'] {
		min-block-size: 16rem;
	}

	/*
	 * On paper a rule starts each example and its title is a heading. A small control demo sits on
	 * a white card with the container hairline, starting at its top left. A full-width demo, or a
	 * framed app shell, sits on the page with no box of its own.
	 */
	:global([data-theme='paper']) section {
		padding-block-start: var(--palta-space-6);
		border-block-start: 1px solid var(--palta-color-card-rule);
	}

	:global([data-theme='paper']) h2 {
		color: var(--palta-color-content-primary);
		font-weight: var(--palta-weight-strong);
	}

	:global([data-theme='paper']) .stage {
		justify-content: flex-start;
		padding: var(--palta-space-6);
		border-color: var(--palta-color-card-ring);
		background-color: var(--palta-color-surface-card);
		box-shadow: var(--palta-shadow-card-drop);
	}

	:global([data-theme='paper']) .stage[data-align='center'] {
		min-block-size: 0;
	}

	:global([data-theme='paper']) .stage:is([data-align='start'], :has(> :global(.frame))) {
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
	}

	@media (width < 48rem) {
		.stage[data-align='center'] {
			min-block-size: 12rem;
		}

		.stage {
			padding: var(--palta-space-6) var(--palta-space-4);
		}

		:global([data-theme='paper']) .stage {
			padding-inline: var(--palta-space-4);
		}
	}

	/* Forced colors drop the box shadows that edge these demos, so the stage keeps its own edge. */
	@media (forced-colors: active) {
		:global([data-theme='paper']) .stage:is([data-align='start'], :has(> :global(.frame))) {
			padding: var(--palta-space-12) var(--palta-space-8);
			border: 1px solid var(--palta-color-border-default);
		}
	}

	@media (forced-colors: active) and (width < 48rem) {
		:global([data-theme='paper']) .stage:is([data-align='start'], :has(> :global(.frame))) {
			padding: var(--palta-space-6) var(--palta-space-4);
		}
	}
</style>
