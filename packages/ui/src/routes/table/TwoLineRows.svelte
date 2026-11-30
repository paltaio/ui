<!-- Hosts in 52px rows, each status with the reason for it on a second line. -->
<script lang="ts">
	import { Table } from '#lib';
	import { checkedHosts } from './hosts.js';
	import HostStatus from './HostStatus.svelte';
</script>

<div class="checks">
	<Table.Root aria-label="Health checks" density="two-line">
		<Table.Header>
			<Table.Row>
				<Table.Head>Host</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head type="time">Checked</Table.Head>
				<Table.Head type="number">Load</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each checkedHosts as host (host.name)}
				<Table.Row>
					<Table.Cell>{host.name}</Table.Cell>
					<Table.Cell>
						<HostStatus status={host.status} />
						<span class="reason">{host.reason}</span>
					</Table.Cell>
					<Table.Cell>{host.region}</Table.Cell>
					<Table.Cell type="time">{host.checked}</Table.Cell>
					<Table.Cell type="number">{host.load}%</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.checks {
		inline-size: 100%;
	}

	.reason {
		display: block;
		overflow: hidden;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		text-overflow: ellipsis;
	}
</style>
