<!--
Hosts with sortable columns, a checkbox per row, a bar of actions on the selected rows and a menu
of actions on each row.
-->
<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, Checkbox, DropdownMenu, Table, type TableSort } from '#lib';
	import { iconClose, iconConsole, iconDelete, iconMore, iconRefresh } from '#lib/icons/index.js';
	import { formatSize, formatUptime, type Host } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	let { hosts, onremove }: { hosts: Host[]; onremove: (names: string[]) => void } = $props();

	type Column = 'name' | 'region' | 'uptime' | 'size';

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
		onremove(names);
		for (const name of names) selected.delete(name);
		message = names.length === 1 ? `Deleted ${names[0]}.` : `Deleted ${names.length} hosts.`;
	}
</script>

<div class="column">
	<div class="bar">
		{#if selected.size > 0}
			<span class="count">{selected.size} selected</span>
			<Button size="sm" icon={iconRefresh} onclick={() => restart([...selected])}>Restart</Button>
			<Button size="sm" variant="danger" icon={iconDelete} onclick={() => remove([...selected])}>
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
							onCheckedChange={(on) => (on ? selected.add(host.name) : selected.delete(host.name))}
						/>
					</Table.Cell>
					<Table.Cell class="name" title={host.name}>{host.name}</Table.Cell>
					<Table.Cell>{host.region}</Table.Cell>
					<Table.Cell><HostStatus status={host.status} /></Table.Cell>
					<Table.Cell align="end">{formatUptime(host.uptime)}</Table.Cell>
					<Table.Cell align="end">{formatSize(host.size)}</Table.Cell>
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

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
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
