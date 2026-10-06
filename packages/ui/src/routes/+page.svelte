<script lang="ts">
	import { resolve } from '$app/paths';
	import { pages } from './pages.js';
</script>

<svelte:head>
	<title>palta-ui</title>
</svelte:head>

<h1>palta-ui</h1>
<p>
	Tokens, icons and components from <code>@palta/tokens</code> and <code>@palta/ui</code>. The
	appearance settings apply to every page and are saved in this browser.
</p>
<ul>
	{#each pages.filter(({ id }) => id !== '/') as { id, label } (id)}
		<li><a href={resolve(id)}>{label}</a></li>
	{/each}
</ul>

<style>
	h1 {
		margin-block-end: var(--palta-space-4);
		font-family: var(--palta-font-display);
		font-size: var(--palta-text-display);
		line-height: var(--palta-leading-display);
		letter-spacing: var(--palta-tracking-display);
		font-weight: var(--palta-weight-strong);
	}

	p {
		color: var(--palta-color-content-secondary);
	}

	ul {
		margin-block: var(--palta-space-6) 0;
		padding-inline-start: var(--palta-space-5);
	}

	a {
		color: var(--palta-color-link);
	}
</style>
