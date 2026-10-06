<script lang="ts">
	import { Icon } from '#lib';
	import { icons } from '#lib/icons/index.js';
</script>

<svelte:head>
	<title>Icons - palta-ui</title>
</svelte:head>

<h1>Icons</h1>

<ul>
	{#each Object.entries(icons) as [name, icon] (name)}
		<li>
			<Icon {icon} />
			<code>{name}</code>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
		gap: 0.5rem;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		padding-block: 0.75rem;
		font-size: 1.5rem;
	}

	code {
		font-size: 0.75rem;
	}
</style>
