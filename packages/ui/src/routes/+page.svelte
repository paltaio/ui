<script lang="ts">
	import { href, pages } from './pages.js';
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
		<li><a href={href(id)}>{label}</a></li>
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

	/* On paper the pages are a plain index in columns. */
	:global([data-theme='paper']) h1,
	:global([data-theme='paper']) p,
	:global([data-theme='paper']) ul {
		max-inline-size: 52rem;
		margin-inline: auto;
	}

	:global([data-theme='paper']) p {
		margin-block-start: 0;
		color: var(--palta-color-content-tertiary);
	}

	:global([data-theme='paper']) ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
		column-gap: var(--palta-space-6);
		margin-block-start: var(--palta-space-8);
		padding: 0;
		list-style: none;
	}

	:global([data-theme='paper']) li {
		display: flex;
		align-items: center;
		min-block-size: var(--palta-control-md);
	}

	:global([data-theme='paper']) a {
		color: var(--palta-color-content-primary);
		text-decoration: none;
	}

	@media (hover: hover) {
		:global([data-theme='paper']) a:hover {
			text-decoration: underline;
		}
	}
</style>
