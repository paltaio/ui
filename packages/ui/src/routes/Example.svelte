<!--
@component
A titled preview stage on a gallery page. Children are laid out in a wrapping row.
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
		align-items: center;
		gap: var(--palta-space-3);
		min-block-size: calc(var(--palta-space-12) * 2);
		padding: var(--palta-space-8);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-card);
		box-shadow: var(--palta-shadow-card);
	}

	@media (width < 48rem) {
		.stage {
			padding: var(--palta-space-4);
		}
	}
</style>
