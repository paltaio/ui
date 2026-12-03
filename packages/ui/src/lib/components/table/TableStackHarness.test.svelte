<!--
A table of hosts in a box `width` wide, with a role on each cell for the stacked layout: a
checkbox, the name as the title, the status as the state, region, size and pool as facts, uptime
and created as lines, an id with no role, a Restart button and a row menu in the actions cell, and
a details button in the last cell. Rows are `row-01`, `row-02`, ... by test id. With `titleLink`
each name is a link.
-->
<script lang="ts" module>
	const longName =
		'build-runner-for-the-nightly-release-pipeline-of-the-storage-cluster-in-the-west-region-backup';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, Checkbox, DropdownMenu, StatusBadge, Table } from '#lib';
	import { iconMore } from '../../icons/index.js';

	let {
		width = '390px',
		stack = true,
		rows = 5,
		selected = [],
		expanded = [],
		longTitle = false,
		longFacts = false,
		enter = false,
		titleLink = false,
		panel,
		quick
	}: {
		/** Inline size of the box around the table. */
		width?: string;
		stack?: boolean;
		rows?: number;
		/** Names of the hosts selected at the start. */
		selected?: string[];
		/** Names of the hosts whose details are open at the start. */
		expanded?: string[];
		/** Gives the first host a name that wraps to more than two lines when stacked. */
		longTitle?: boolean;
		/**
		 * Gives every host a region too wide to share the state's line at 390px, and a pool wider
		 * than the whole item.
		 */
		longFacts?: boolean;
		/** Sets `enter` on each body row as it is created. */
		enter?: boolean;
		/** Renders each name as a link to its host. */
		titleLink?: boolean;
		/** Sets `--palta-duration-panel` around the table. */
		panel?: string;
		/** Sets `--palta-duration-quick` around the table. */
		quick?: string;
	} = $props();

	const regions = ['eu-west', 'us-east', 'ap-south'];

	const hosts = $derived(
		Array.from({ length: rows }, (_, index) => {
			const n = String(index + 1).padStart(2, '0');
			return {
				row: `row-${n}`,
				name: index === 0 && longTitle ? longName : `host-${n}`,
				id: `7f3a-${n}`,
				region: longFacts
					? `${regions[index % regions.length]}-availability-zone-c`
					: regions[index % regions.length],
				size: `${(index + 1) * 20} GB`,
				pool: longFacts
					? `shared-pool-${(index % 2) + 1}-for-batch-workloads-in-every-region-of-the-western-hemisphere`
					: `pool-${(index % 2) + 1}`,
				uptime: `${index + 2}d 4h`,
				created: `2026-0${(index % 9) + 1}-12 08:30`
			};
		})
	);

	const picked = new SvelteSet<string>(untrack(() => selected));
	const opened = new SvelteSet<string>(untrack(() => expanded));
	const all = $derived(hosts.length > 0 && hosts.every((host) => picked.has(host.name)));
	const some = $derived(!all && hosts.some((host) => picked.has(host.name)));
</script>

<input aria-label="Start" />

<div
	style:inline-size={width}
	style:--palta-duration-panel={panel}
	style:--palta-duration-quick={quick}
>
	<Table.Root aria-label="Hosts" {stack}>
		<Table.Header>
			<Table.Row>
				<Table.Head>
					<Checkbox
						aria-label="Select all hosts"
						checked={all}
						indeterminate={some}
						onCheckedChange={(on) => {
							if (on) for (const host of hosts) picked.add(host.name);
							else picked.clear();
						}}
					/>
				</Table.Head>
				<Table.Head sort="ascending" onSort={() => {}}>Name</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head sort="none" onSort={() => {}}>Region</Table.Head>
				<Table.Head type="number">Size</Table.Head>
				<Table.Head>Pool</Table.Head>
				<Table.Head>Uptime</Table.Head>
				<Table.Head type="time">Created</Table.Head>
				<Table.Head type="id">ID</Table.Head>
				<Table.Head actions>Actions</Table.Head>
				<Table.Head>Details</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts as host (host.row)}
				<Table.Row
					{enter}
					selected={picked.has(host.name)}
					expanded={opened.has(host.name)}
					onExpandedChange={(open) => (open ? opened.add(host.name) : opened.delete(host.name))}
					data-testid={host.row}
				>
					{#snippet detail()}
						<p>Last restart by the scheduler.</p>
					{/snippet}
					<Table.Cell>
						<Checkbox
							aria-label={`Select ${host.name}`}
							checked={picked.has(host.name)}
							onCheckedChange={(on) => (on ? picked.add(host.name) : picked.delete(host.name))}
						/>
					</Table.Cell>
					<Table.Cell stack="title">
						{#if titleLink}<a href={`#${host.row}`}>{host.name}</a>{:else}{host.name}{/if}
					</Table.Cell>
					<Table.Cell stack="state">
						<StatusBadge status="success">Running</StatusBadge>
					</Table.Cell>
					<Table.Cell stack="fact" label="Region"><span>{host.region}</span></Table.Cell>
					<Table.Cell stack="fact" label="Size" type="number"><span>{host.size}</span></Table.Cell>
					<Table.Cell stack="fact" label="Pool"><span>{host.pool}</span></Table.Cell>
					<Table.Cell stack="line" label="Uptime"><span>{host.uptime}</span></Table.Cell>
					<Table.Cell stack="line" label="Created" type="time">
						<span>{host.created}</span>
					</Table.Cell>
					<Table.Cell type="id">{host.id}</Table.Cell>
					<Table.Cell actions>
						<Button variant="ghost" size="sm">Restart</Button>
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										variant="ghost"
										size="sm"
										icon={iconMore}
										aria-label={`Actions for ${host.name}`}
									/>
								{/snippet}
							</DropdownMenu.Trigger>
							<DropdownMenu.Content>
								<DropdownMenu.Item>Stop</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</Table.Cell>
					<Table.Cell>
						<Table.Expand label={`Details of ${host.name}`} />
					</Table.Cell>
				</Table.Row>
			{:else}
				<Table.Empty>No hosts</Table.Empty>
			{/each}
		</Table.Body>
		<Table.Footer>
			<Table.Row>
				<Table.Cell colspan={11}>{hosts.length} hosts</Table.Cell>
			</Table.Row>
		</Table.Footer>
	</Table.Root>
</div>
