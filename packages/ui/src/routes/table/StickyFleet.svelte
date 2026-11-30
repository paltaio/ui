<!-- A hundred hosts in a 20rem tall box whose header row stays at its top. -->
<script lang="ts">
	import { Table } from '#lib';
	import { formatSize, formatUptime, hundredHosts } from './hosts.js';
	import HostStatus from './HostStatus.svelte';
</script>

<div class="column">
	<Table.Root stickyHeader containerClass="tall" aria-label="Fleet">
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head align="end">Uptime</Table.Head>
				<Table.Head align="end">Size</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hundredHosts as host (host.name)}
				<Table.Row>
					<Table.Cell>{host.name}</Table.Cell>
					<Table.Cell>{host.region}</Table.Cell>
					<Table.Cell><HostStatus status={host.status} /></Table.Cell>
					<Table.Cell align="end">{formatUptime(host.uptime)}</Table.Cell>
					<Table.Cell align="end">{formatSize(host.size)}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.column {
		inline-size: 100%;
	}

	.column :global(.tall) {
		block-size: 20rem;
	}
</style>
