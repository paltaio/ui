<!-- Hosts filtered by name, with an empty row and a button that clears the filter. -->
<script lang="ts">
	import { Button, Input, Table } from '#lib';
	import { iconSearch } from '#lib/icons/index.js';
	import { formatSize, type Host } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	let { hosts }: { hosts: Host[] } = $props();

	let query = $state('gpu');
	const found = $derived(hosts.filter((host) => host.name.includes(query.trim().toLowerCase())));
</script>

<div class="column">
	<Input bind:value={query} type="search" icon={iconSearch} aria-label="Filter hosts" />
	<Table.Root aria-label="Hosts matching the filter">
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head align="end">Size</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each found as host (host.name)}
				<Table.Row>
					<Table.Cell>{host.name}</Table.Cell>
					<Table.Cell>{host.region}</Table.Cell>
					<Table.Cell><HostStatus status={host.status} /></Table.Cell>
					<Table.Cell align="end">{formatSize(host.size)}</Table.Cell>
				</Table.Row>
			{:else}
				<Table.Empty>
					<p>No hosts match "{query.trim()}".</p>
					<Button size="sm" onclick={() => (query = '')}>Clear filter</Button>
				</Table.Empty>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	p {
		margin: 0;
	}
</style>
