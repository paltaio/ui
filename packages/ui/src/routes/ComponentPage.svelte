<!--
@component
A gallery page for one component: its name, its import line, a link to its markdown doc, and the
`Example` sections passed as children. `imports` names the exports in the import line and
defaults to `name`; `lines` replaces the import line with lines of its own. `doc` names the file
in `docs/` and defaults to `name` in lower case.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { Button } from '#lib';
	import { iconEntry } from '#lib/icons/index.js';

	interface Props {
		name: string;
		imports?: string[];
		lines?: string[];
		doc?: string;
		children: Snippet;
	}

	let { name, imports = [name], lines, doc = name.toLowerCase(), children }: Props = $props();
	const importLines = $derived(lines ?? [`import { ${imports.join(', ')} } from '@paltaio/ui';`]);
</script>

<svelte:head>
	<title>{name} - palta-ui</title>
</svelte:head>

<article>
	<header>
		<div class="title">
			<h1>{name}</h1>
			{#each importLines as line (line)}
				<code>{line}</code>
			{/each}
		</div>
		<Button
			class="doc-link"
			size="sm"
			icon={iconEntry}
			href={resolve('/[doc].md', { doc })}
			target="_blank"
			rel="noopener"
		>
			Markdown
		</Button>
	</header>
	{@render children()}
</article>

<style>
	article {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-8);
		max-inline-size: 52rem;
		margin-inline: auto;
		/* Its own layer so sidebar collapse shifts the centered page without repainting its content. */
		will-change: transform;
	}

	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--palta-space-4);
	}

	/* The title shrinks in a narrow header; the doc link keeps its width. */
	header :global(.doc-link) {
		flex: none;
	}

	.title {
		display: grid;
		gap: var(--palta-space-2);
		min-inline-size: 0;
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
