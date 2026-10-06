<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>palta-ui</title>
</svelte:head>

<main>
	<h1>palta-ui</h1>
	<nav>
		<a href={resolve('/icons')}>Icons</a>
	</nav>
	<p>Body text in Instrument Sans on the graphite surface.</p>
	<p><code>--palta-color-surface-base</code></p>
	<button type="button">Focus me</button>
</main>

<style>
	main {
		display: grid;
		gap: var(--palta-space-4);
		justify-items: start;
		padding: var(--palta-space-8);
	}

	h1 {
		font-family: var(--palta-font-display);
		font-size: var(--palta-text-display);
		line-height: var(--palta-leading-display);
		letter-spacing: var(--palta-tracking-display);
		font-weight: var(--palta-weight-strong);
	}
</style>
