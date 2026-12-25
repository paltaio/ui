<!--
@component
The window of a phone: `title` names the page shown, and `children` is the bar at its bottom.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, children }: { title?: string; children: Snippet } = $props();
</script>

<div class="frame" data-ring>
	<p>{title}</p>
	{@render children()}
</div>

<style>
	.frame {
		display: grid;
		grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
		inline-size: min(100%, 390px);
		block-size: 12rem;
		overflow: hidden;
		border-radius: var(--palta-radius-lg);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	p {
		margin: 0;
		padding: var(--palta-space-4);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
	}
</style>
