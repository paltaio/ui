<!--
Hosts in a table that stacks each row into an item below 600px: the name as its title, the
status, region and size under it, uptime and created on lines of their own, the id hidden.
-->
<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, Checkbox, DropdownMenu, Table, type TableSort, type TableVariant } from '#lib';
	import { iconConsole, iconDelete, iconMore, iconRefresh } from '#lib/icons/index.js';
	import { formatSize, formatUptime, hostsWithIds, type HostWithId } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	let { label, variant }: { label: string; variant?: TableVariant } = $props();

	const id = $props.id();

	let hosts: readonly HostWithId[] = $state.raw(hostsWithIds);
	let sort: Exclude<TableSort, 'none'> = $state('ascending');
	const sorted = $derived(
		hosts.toSorted((a, b) => (sort === 'ascending' ? 1 : -1) * a.name.localeCompare(b.name))
	);

	const selected = new SvelteSet<string>();
	const all = $derived(hosts.length > 0 && hosts.every((host) => selected.has(host.name)));
	const some = $derived(!all && hosts.some((host) => selected.has(host.name)));

	let message = $state('');

	function remove(name: string) {
		hosts = hosts.filter((host) => host.name !== name);
		selected.delete(name);
		message = `Deleted ${name}.`;
	}
</script>

<div class="hosts">
	<h3 {id}>{label}</h3>
	<Table.Root aria-labelledby={id} {variant} stack>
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
				<Table.Head
					{sort}
					onSort={() => (sort = sort === 'ascending' ? 'descending' : 'ascending')}
				>
					Name
				</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head type="number">Size</Table.Head>
				<Table.Head type="number">Uptime</Table.Head>
				<Table.Head type="time">Created</Table.Head>
				<Table.Head type="id">ID</Table.Head>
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
					<Table.Cell stack="title">{host.name}</Table.Cell>
					<Table.Cell stack="state">
						<HostStatus status={host.status} />
					</Table.Cell>
					<Table.Cell stack="fact" label="Region">{host.region}</Table.Cell>
					<Table.Cell stack="fact" label="Size" type="number">{formatSize(host.size)}</Table.Cell>
					<Table.Cell stack="line" label="Uptime" type="number">
						{formatUptime(host.uptime)}
					</Table.Cell>
					<Table.Cell stack="line" label="Created" type="time">{host.created}</Table.Cell>
					<Table.Cell type="id">{host.id}</Table.Cell>
					<Table.Cell actions>
						<span class="actions">
							<Button
								size="sm"
								variant="ghost"
								icon={iconRefresh}
								aria-label={`Restart ${host.name}`}
								onclick={() => (message = `Restarting ${host.name}.`)}
							/>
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
										onSelect={() => remove(host.name)}
									>
										Delete
									</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						</span>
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
	.hosts {
		display: grid;
		inline-size: 100%;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
	}

	.actions {
		display: inline-flex;
		gap: var(--palta-space-1);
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

	.status {
		min-block-size: var(--palta-leading-body);
		color: var(--palta-color-content-secondary);
	}
</style>
