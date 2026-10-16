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

	@media (width < 48rem) {
		.stage[data-align='center'] {
			min-block-size: 12rem;
		}

		.stage {
			padding: var(--palta-space-6) var(--palta-space-4);
		}
	}
</style>
