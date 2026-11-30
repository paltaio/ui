<!--
Sixty hosts in a card no taller than the window less what the gallery keeps at its top. The page
scrolls the card into view, then the rows scroll under the header inside it.
-->
<script lang="ts">
	import { Table } from '#lib';
	import { formatSize, formatUptime, hundredHosts } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	const hosts = hundredHosts.slice(0, 60);
</script>

<div class="fleet">
	<Table.Root aria-label="Sixty hosts" stickyHeader="viewport">
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head type="number">Uptime</Table.Head>
				<Table.Head type="number">Size</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts as host (host.name)}
				<Table.Row>
					<Table.Cell>{host.name}</Table.Cell>
					<Table.Cell>{host.region}</Table.Cell>
					<Table.Cell>
						<HostStatus status={host.status} />
					</Table.Cell>
					<Table.Cell type="number">{formatUptime(host.uptime)}</Table.Cell>
					<Table.Cell type="number">{formatSize(host.size)}</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	/*
	 * Beside the sidebar nothing sticks in the page, which scrolls inside an inset with a canvas gap
	 * and the inset's 1px border above and below it; one more pixel lets a whole-pixel scroll place
	 * the card fully inside the inset. In the narrow layout the inset fills the window under a
	 * sticky bar.
	 */
	.fleet {
		--palta-table-sticky-top: calc(2 * (var(--palta-gap-canvas) + 1px) + 1px);

		inline-size: 100%;
	}

	@container palta-sidebar-narrow (width >= 0) {
		.fleet {
			--palta-table-sticky-top: calc(2 * var(--palta-space-2) + var(--palta-control-sm) + 1px);
		}
	}
</style>
