<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, Checkbox, DropdownMenu, Input, StatusBadge, Table } from '#lib';
	import type { BadgeTone, TableSort } from '#lib';
	import {
		iconClose,
		iconConsole,
		iconDelete,
		iconMore,
		iconRefresh,
		iconSearch
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import AdminPage from './AdminPage.svelte';
	import Events from './Events.svelte';
	import HostSheet from './HostSheet.svelte';
	import LinksExample from './LinksExample.svelte';
	import { fleet, hosts as initialHosts, type Status } from './hosts.js';
	import Overview from './Overview.svelte';

	type Column = 'name' | 'region' | 'uptime' | 'size';

	const statuses: Record<Status, [BadgeTone, string]> = {
		running: ['success', 'Online'],
		degraded: ['warning', 'Degraded'],
		stopped: ['neutral', 'Stopped']
	};

	const uptime = (hours: number) =>
		hours === 0 ? '-' : hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
	const size = (gb: number, digits = 0) =>
		`${gb.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })} GB`;

	let hosts = $state.raw(initialHosts);

	let sortColumn: Column = $state('name');
	let sortDirection: 'ascending' | 'descending' = $state('ascending');

	const sortOf = (column: Column): TableSort => (column === sortColumn ? sortDirection : 'none');

	function sortBy(column: Column) {
		if (column === sortColumn) {
			sortDirection = sortDirection === 'ascending' ? 'descending' : 'ascending';
		} else {
			sortColumn = column;
			sortDirection = 'ascending';
		}
	}

	const sorted = $derived.by(() => {
		const sign = sortDirection === 'ascending' ? 1 : -1;
		return hosts.toSorted((a, b) => {
			const first = a[sortColumn];
			const second = b[sortColumn];
			const order =
				typeof first === 'number' && typeof second === 'number'
					? first - second
					: String(first).localeCompare(String(second));
			return sign * order || a.name.localeCompare(b.name);
		});
	});

	const selected = new SvelteSet<string>();
	const all = $derived(hosts.length > 0 && hosts.every((host) => selected.has(host.name)));
	const some = $derived(!all && hosts.some((host) => selected.has(host.name)));

	let message = $state('');

	function restart(names: string[]) {
		message = names.length === 1 ? `Restarting ${names[0]}.` : `Restarting ${names.length} hosts.`;
	}

	function remove(names: string[]) {
		hosts = hosts.filter((host) => !names.includes(host.name));
		for (const name of names) selected.delete(name);
		message = names.length === 1 ? `Deleted ${names[0]}.` : `Deleted ${names.length} hosts.`;
	}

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
	const backupLabels = { success: 'Done', warning: 'Slow', danger: 'Failed' } as const;

	let query = $state('gpu');
	const found = $derived(hosts.filter((host) => host.name.includes(query.trim().toLowerCase())));
</script>

{#snippet badge(status: Status)}
	<StatusBadge status={statuses[status][0]}>{statuses[status][1]}</StatusBadge>
{/snippet}

<ComponentPage name="Table" imports={['Checkbox', 'DropdownMenu', 'StatusBadge', 'Table']}>
	<Example title="Card, on an overview page" align="start">
		<Overview />
	</Example>

	<Example title="Plain, on an admin page" align="start">
		<AdminPage />
	</Example>

	<Example title="Plain, in a side sheet">
		<HostSheet />
	</Example>

	<Example title="Compact card with a caption, for an event log" align="start">
		<Events />
	</Example>

	<Example title="Sorting, selection, and row menus">
		<div class="column">
			<div class="bar">
				{#if selected.size > 0}
					<span class="count">{selected.size} selected</span>
					<Button size="sm" icon={iconRefresh} onclick={() => restart([...selected])}>
						Restart
					</Button>
					<Button
						size="sm"
						variant="danger"
						icon={iconDelete}
						onclick={() => remove([...selected])}
					>
						Delete
					</Button>
					<span class="spacer"></span>
					<Button size="sm" variant="ghost" icon={iconClose} onclick={() => selected.clear()}>
						Clear selection
					</Button>
				{:else}
					<span class="count">{hosts.length} hosts</span>
				{/if}
			</div>
			<Table.Root aria-label="Hosts">
				<Table.Header>
					<Table.Row>
						<Table.Head>
							<Checkbox
								aria-label="Select all hosts"
								checked={all}
								indeterminate={some}
								onCheckedChange={(on) => {
									if (on) for (const host of hosts) selected.add(host.name);
									else selected.clear();
								}}
							/>
						</Table.Head>
						<Table.Head sort={sortOf('name')} onSort={() => sortBy('name')}>Name</Table.Head>
						<Table.Head sort={sortOf('region')} onSort={() => sortBy('region')}>Region</Table.Head>
						<Table.Head>Status</Table.Head>
						<Table.Head align="end" sort={sortOf('uptime')} onSort={() => sortBy('uptime')}>
							Uptime
						</Table.Head>
						<Table.Head align="end" sort={sortOf('size')} onSort={() => sortBy('size')}>
							Size
						</Table.Head>
						<Table.Head>Created</Table.Head>
						<Table.Head actions>Actions</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each sorted as host (host.name)}
						<Table.Row selected={selected.has(host.name)}>
							<Table.Cell>
								<Checkbox
									aria-label={`Select ${host.name}`}
									checked={selected.has(host.name)}
									onCheckedChange={(on) =>
										on ? selected.add(host.name) : selected.delete(host.name)}
								/>
							</Table.Cell>
							<Table.Cell class="name" title={host.name}>{host.name}</Table.Cell>
							<Table.Cell>{host.region}</Table.Cell>
							<Table.Cell>{@render badge(host.status)}</Table.Cell>
							<Table.Cell align="end">{uptime(host.uptime)}</Table.Cell>
							<Table.Cell align="end">{size(host.size)}</Table.Cell>
							<Table.Cell class="muted">{host.created}</Table.Cell>
							<Table.Cell actions>
								<DropdownMenu.Root>
									<DropdownMenu.Trigger>
										{#snippet child({ props })}
											<Button
												{...props}
												size="sm"
												variant="ghost"
												icon={iconMore}
												aria-label={`Actions for ${host.name}`}
											/>
										{/snippet}
									</DropdownMenu.Trigger>
									<DropdownMenu.Content align="end">
										<DropdownMenu.Item icon={iconRefresh} onSelect={() => restart([host.name])}>
											Restart
										</DropdownMenu.Item>
										<DropdownMenu.Item
											icon={iconConsole}
											onSelect={() => (message = `Opened the console of ${host.name}.`)}
										>
											Open console
										</DropdownMenu.Item>
										<DropdownMenu.Separator />
										<DropdownMenu.Item
											icon={iconDelete}
											variant="danger"
											onSelect={() => remove([host.name])}
										>
											Delete
										</DropdownMenu.Item>
									</DropdownMenu.Content>
								</DropdownMenu.Root>
							</Table.Cell>
						</Table.Row>
					{:else}
						<Table.Empty>
							<p>Every host is deleted. Reload the page to get them back.</p>
						</Table.Empty>
					{/each}
				</Table.Body>
			</Table.Root>
			<p class="status" role="status">{message}</p>
		</div>
	</Example>

	<Example title="Compact">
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
							<Table.Cell align="end">{size(backup.size, 1)}</Table.Cell>
							<Table.Cell>
								<StatusBadge variant="ghost" status={backup.status}>
									{backupLabels[backup.status]}
								</StatusBadge>
							</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
				<Table.Footer>
					<Table.Row>
						<Table.Cell colspan={3}>{backups.length} backups</Table.Cell>
						<Table.Cell align="end">
							{size(
								backups.reduce((sum, backup) => sum + backup.size, 0),
								1
							)}
						</Table.Cell>
						<Table.Cell />
					</Table.Row>
				</Table.Footer>
			</Table.Root>
		</div>
	</Example>

	<Example title="Sticky header">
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
					{#each fleet as host (host.name)}
						<Table.Row>
							<Table.Cell>{host.name}</Table.Cell>
							<Table.Cell>{host.region}</Table.Cell>
							<Table.Cell>{@render badge(host.status)}</Table.Cell>
							<Table.Cell align="end">{uptime(host.uptime)}</Table.Cell>
							<Table.Cell align="end">{size(host.size)}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>

	<Example title="Empty">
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
							<Table.Cell>{@render badge(host.status)}</Table.Cell>
							<Table.Cell align="end">{size(host.size)}</Table.Cell>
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
	</Example>

	<Example title="Narrow container">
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
							<Table.Cell>{@render badge(host.status)}</Table.Cell>
							<Table.Cell align="end">{size(host.size)}</Table.Cell>
							<Table.Cell class="muted">{host.created}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>

	<Example title="Links in cells" align="start">
		<LinksExample />
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.narrow {
		inline-size: min(100%, 20rem);
	}

	.column :global(.tall) {
		block-size: 20rem;
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2);
		min-block-size: var(--palta-control-sm);
	}

	.count {
		margin-inline-end: var(--palta-space-2);
		white-space: nowrap;
		color: var(--palta-color-content-secondary);
		font-variant-numeric: tabular-nums;
	}

	.spacer {
		flex: 1;
	}

	.column :global(.name) {
		max-inline-size: 12rem;
	}

	.column :global(.muted) {
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
	}

	.status {
		margin: 0;
		min-block-size: var(--palta-leading-body);
		color: var(--palta-color-content-secondary);
	}

	p {
		margin: 0;
	}
</style>
