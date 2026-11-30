<!-- The hosts of one region in a table that stacks below 600px, or its empty row. -->
<script lang="ts">
	import { Table } from '#lib';
	import { formatSize, hostsWithIds } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	let { region }: { region: string } = $props();

	const id = $props.id();
	const hosts = $derived(hostsWithIds.filter((host) => host.region === region));
</script>

<div class="region">
	<h3 {id}>Hosts in {region}</h3>
	<Table.Root aria-labelledby={id} stack>
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head type="number">Size</Table.Head>
				<Table.Head type="time">Created</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts as host (host.name)}
				<Table.Row>
					<Table.Cell stack="title">{host.name}</Table.Cell>
					<Table.Cell stack="state">
						<HostStatus status={host.status} />
					</Table.Cell>
					<Table.Cell stack="fact" label="Size" type="number">{formatSize(host.size)}</Table.Cell>
					<Table.Cell stack="fact" label="Created" type="time">{host.created}</Table.Cell>
				</Table.Row>
			{:else}
				<Table.Empty>
					<p>No hosts in {region} yet.</p>
				</Table.Empty>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.region {
		display: grid;
		inline-size: 100%;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
	}

	h3 {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-weight: var(--palta-weight-medium);
	}

	p {
		margin: 0;
	}
</style>
