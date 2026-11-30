<!-- Five hosts in a column at most 20rem wide, where the table scrolls sideways. -->
<script lang="ts">
	import { Table } from '#lib';
	import { formatSize, type Host } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	let { hosts }: { hosts: Host[] } = $props();
</script>

<div class="narrow">
	<Table.Root aria-label="Hosts in a narrow panel">
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head align="end">Size</Table.Head>
				<Table.Head>Created</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts.slice(0, 5) as host (host.name)}
				<Table.Row>
					<Table.Cell>{host.name}</Table.Cell>
					<Table.Cell>{host.region}</Table.Cell>
					<Table.Cell><HostStatus status={host.status} /></Table.Cell>
					<Table.Cell align="end">{formatSize(host.size)}</Table.Cell>
					<Table.Cell>{host.created}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.narrow {
		inline-size: min(100%, 20rem);
	}
</style>
