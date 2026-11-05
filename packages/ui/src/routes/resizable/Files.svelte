<!--
@component
The files of the examples' project, as a list of buttons. With `tree` the list fills its panel as a
file tree.
-->
<script lang="ts">
	import { Icon } from '#lib';
	import { iconEntry, iconScript } from '#lib/icons/index.js';

	let { tree = false }: { tree?: boolean } = $props();

	const files = [
		{ name: 'deploy.ts', icon: iconScript },
		{ name: 'routes.ts', icon: iconScript },
		{ name: 'retention.toml', icon: iconEntry },
		{ name: 'README.md', icon: iconEntry }
	];
</script>

<ul class={['files', tree && 'tree']}>
	{#each files as file (file.name)}
		<li>
			<button type="button"><Icon icon={file.icon} />{file.name}</button>
		</li>
	{/each}
</ul>

<style>
	.files {
		display: grid;
		margin: 0;
		padding: var(--palta-space-1);
		list-style: none;
	}

	.files.tree {
		align-content: start;
		inline-size: 100%;
		padding: var(--palta-space-2);
	}

	.files button {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		inline-size: 100%;
		min-block-size: var(--palta-control-sm);
		padding-inline: var(--palta-space-2);
		border: 0;
		border-radius: var(--palta-radius-md);
		background: none;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		text-align: start;
		white-space: nowrap;
		cursor: pointer;
	}

	.files button:focus-visible {
		outline-offset: var(--palta-focus-offset-inside);
	}

	@media (hover: hover) {
		.files button:hover {
			background-color: var(--palta-color-state-hover);
			color: var(--palta-color-content-primary);
		}
	}
</style>
