<script lang="ts">
	import { href, pages } from './pages.js';
</script>

<svelte:head>
	<title>palta-ui</title>
</svelte:head>

<h1>palta-ui</h1>
<p>
	Tokens, icons and components from <code>@paltaio/ui-tokens</code> and <code>@paltaio/ui</code>.
	The appearance settings apply to every page and are saved in this browser.
</p>
<ul>
	{#each pages.filter(({ id }) => id !== '/') as { id, label } (id)}
		<li><a href={href(id)}>{label}</a></li>
	{/each}
</ul>

<style>
	h1,
	p,
	ul {
		max-inline-size: 52rem;
		margin-inline: auto;
	}

	h1 {
		margin-block-end: var(--palta-space-4);
		font-family: var(--palta-font-display);
		font-size: var(--palta-text-display);
		line-height: var(--palta-leading-display);
		letter-spacing: var(--palta-tracking-display);
		font-weight: var(--palta-weight-strong);
	}

	p {
		margin-block-start: 0;
		color: var(--palta-color-content-tertiary);
	}

	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		column-gap: var(--palta-space-6);
		margin-block: var(--palta-space-8) 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		align-items: center;
		min-block-size: var(--palta-control-md);
	}

	a {
		color: var(--palta-color-content-primary);
		text-decoration: none;
	}

	@media (hover: hover) {
		a:hover {
			text-decoration: underline;
		}
	}
</style>
