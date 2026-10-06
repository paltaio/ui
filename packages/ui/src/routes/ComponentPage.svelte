<!--
@component
A gallery page for one component: its name, its import line, and the `Example` sections passed as
children.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		name: string;
		children: Snippet;
	}

	let { name, children }: Props = $props();
	const importLine = $derived(`import { ${name} } from '@palta/ui';`);
</script>

<svelte:head>
	<title>{name} - palta-ui</title>
</svelte:head>

<article>
	<header>
		<h1>{name}</h1>
		<code>{importLine}</code>
	</header>
	{@render children()}
</article>

<style>
	article {
		display: grid;
		gap: var(--palta-space-8);
		max-inline-size: 52rem;
		margin-inline: auto;
	}

	header {
		display: grid;
		gap: var(--palta-space-2);
	}

	h1 {
		margin: 0;
		font-family: var(--palta-font-display);
		font-size: var(--palta-text-display);
		line-height: var(--palta-leading-display);
		letter-spacing: var(--palta-tracking-display);
		font-weight: var(--palta-weight-strong);
	}

	code {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}
</style>
