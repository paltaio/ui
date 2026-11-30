<!-- Last night's backups in a compact table, with a footer that totals their size. -->
<script lang="ts">
	import { StatusBadge, Table } from '#lib';
	import { formatSize } from './hosts.js';

	const backups = [
		{
			host: 'db-primary',
			started: '2026-10-09 02:00',
			duration: '14m 08s',
			size: 212.4,
			status: 'success'
		},
		{
			host: 'backup-01',
			started: '2026-10-09 02:15',
			duration: '1h 02m',
			size: 1840.0,
			status: 'success'
		},
		{
			host: 'web-01',
			started: '2026-10-09 02:30',
			duration: '2m 51s',
			size: 6.2,
			status: 'success'
		},
		{
			host: 'db-replica-01',
			started: '2026-10-09 02:45',
			duration: '31m 40s',
			size: 188.9,
			status: 'warning'
		},
		{
			host: 'worker-03',
			started: '2026-10-09 03:00',
			duration: '0m 04s',
			size: 0,
			status: 'danger'
		}
	] as const;
	const labels = { success: 'Done', warning: 'Slow', danger: 'Failed' } as const;
	const total = backups.reduce((sum, backup) => sum + backup.size, 0);
</script>

<div class="column">
	<Table.Root density="compact" aria-label="Last night's backups">
		<Table.Header>
			<Table.Row>
				<Table.Head>Host</Table.Head>
				<Table.Head>Started</Table.Head>
				<Table.Head align="end">Duration</Table.Head>
				<Table.Head align="end">Size</Table.Head>
				<Table.Head>Result</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each backups as backup (backup.host)}
				<Table.Row>
					<Table.Cell>{backup.host}</Table.Cell>
					<Table.Cell class="muted">{backup.started}</Table.Cell>
					<Table.Cell align="end">{backup.duration}</Table.Cell>
					<Table.Cell align="end">{formatSize(backup.size, 1)}</Table.Cell>
					<Table.Cell>
						<StatusBadge variant="ghost" status={backup.status}>
							{labels[backup.status]}
						</StatusBadge>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
		<Table.Footer>
			<Table.Row>
				<Table.Cell colspan={3}>{backups.length} backups</Table.Cell>
				<Table.Cell align="end">{formatSize(total, 1)}</Table.Cell>
				<Table.Cell />
			</Table.Row>
		</Table.Footer>
	</Table.Root>
</div>

<style>
	.column {
		inline-size: 100%;
	}

	.column :global(.muted) {
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
	}
</style>
