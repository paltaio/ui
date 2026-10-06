<script lang="ts">
	import { Button, Icon } from '#lib';
	import { iconClose } from '#lib/icons/index.js';

	const variants = ['primary', 'soft', 'ghost', 'danger'] as const;
	const sizes = ['sm', 'md'] as const;

	let clicks = $state(0);
</script>

<svelte:head>
	<title>Button - palta-ui</title>
</svelte:head>

<h1>Button</h1>

<p>Clicks: <output>{clicks}</output></p>

<table>
	<thead>
		<tr>
			<th scope="col">Variant</th>
			<th scope="col">Size</th>
			<th scope="col">Default</th>
			<th scope="col">Disabled</th>
			<th scope="col">Loading</th>
			<th scope="col">Link</th>
			<th scope="col">Disabled link</th>
			<th scope="col">Icon only</th>
		</tr>
	</thead>
	<tbody>
		{#each variants as variant (variant)}
			{#each sizes as size (size)}
				<tr>
					<th scope="row">{variant}</th>
					<td>{size}</td>
					<td><Button {variant} {size} onclick={() => clicks++}>Save</Button></td>
					<td><Button {variant} {size} disabled onclick={() => clicks++}>Save</Button></td>
					<td><Button {variant} {size} loading onclick={() => clicks++}>Save</Button></td>
					<td><Button {variant} {size} href="#docs">Docs</Button></td>
					<td><Button {variant} {size} href="#docs" disabled>Docs</Button></td>
					<td>
						<Button {variant} {size} aria-label="Close" onclick={() => clicks++}>
							<Icon icon={iconClose} />
						</Button>
					</td>
				</tr>
			{/each}
		{/each}
	</tbody>
</table>

<style>
	table {
		border-collapse: separate;
		border-spacing: 1rem 0.5rem;
	}

	th,
	td {
		text-align: start;
	}
</style>
