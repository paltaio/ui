<!--
An admin page: a PageHeader over a rule, a Callout, a filter and a plain table of hosts with row
selection, pulled out by the cell padding so its text lines up with the header's.
-->
<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import {
		Breadcrumb,
		Button,
		Callout,
		Checkbox,
		DropdownMenu,
		PageHeader,
		Select,
		Separator,
		StatusBadge,
		Table
	} from '#lib';
	import { iconConsole, iconDelete, iconMore, iconPlus, iconRefresh } from '#lib/icons/index.js';
	import { machines as hosts } from './hosts.js';

	const regions = [
		{ value: 'all', label: 'All regions' },
		{ value: 'eu-west', label: 'eu-west' },
		{ value: 'us-east', label: 'us-east' },
		{ value: 'us-west', label: 'us-west' },
		{ value: 'ap-south', label: 'ap-south' }
	];
	let region = $state('all');
	const shown = $derived(hosts.filter((host) => region === 'all' || host.region === region));

	const selected = new SvelteSet(['build-02']);
	const all = $derived(shown.length > 0 && shown.every((host) => selected.has(host.name)));
	const some = $derived(!all && shown.some((host) => selected.has(host.name)));
</script>

<div class="app">
	<PageHeader title="Hosts" heading={3} description="Machines that run jobs for this team.">
		{#snippet context()}
			<Breadcrumb
				items={[
					{ id: 'admin', label: 'Admin', href: '#admin' },
					{ id: 'hosts', label: 'Hosts' }
				]}
			/>
		{/snippet}
		{#snippet actions()}
			<Button size="sm" variant="primary" icon={iconPlus}>Add a host</Button>
		{/snippet}
	</PageHeader>
	<Separator />
	<div class="body">
		<Callout tone="info" title="gpu-01 is updating to 2.4.1">
			Its jobs moved to build-01 and come back when it restarts.
			{#snippet actions()}
				<Button size="sm">View log</Button>
			{/snippet}
		</Callout>
		<div class="toolbar">
			<div class="select">
				<Select.Root bind:value={region} items={regions}>
					<Select.Trigger size="sm" aria-label="Region" />
					<Select.Content>
						{#each regions as item (item.value)}
							<Select.Item value={item.value}>{item.label}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
			</div>
			<span class="count">{selected.size} selected</span>
		</div>
		<Table.Root aria-label="All hosts" variant="plain">
			<Table.Header>
				<Table.Row>
					<Table.Head>
						<Checkbox
							aria-label="Select all hosts"
							checked={all}
							indeterminate={some}
							onCheckedChange={(on) => {
								for (const host of shown) {
									if (on) selected.add(host.name);
									else selected.delete(host.name);
								}
							}}
						/>
					</Table.Head>
					<Table.Head>Name</Table.Head>
					<Table.Head class="wide-only">Region</Table.Head>
					<Table.Head>Status</Table.Head>
					<Table.Head align="end" class="wide-only">Jobs</Table.Head>
					<Table.Head class="wide-only">Version</Table.Head>
					<Table.Head actions>Actions</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each shown as host (host.name)}
					<Table.Row selected={selected.has(host.name)}>
						<Table.Cell>
							<Checkbox
								aria-label={`Select ${host.name}`}
								checked={selected.has(host.name)}
								onCheckedChange={(on) =>
									on ? selected.add(host.name) : selected.delete(host.name)}
							/>
						</Table.Cell>
						<Table.Cell>{host.name}</Table.Cell>
						<Table.Cell class="wide-only secondary">{host.region}</Table.Cell>
						<Table.Cell>
							<StatusBadge status={host.status}>{host.label}</StatusBadge>
						</Table.Cell>
						<Table.Cell align="end" class="wide-only">{host.jobs}</Table.Cell>
						<Table.Cell class="wide-only secondary">{host.version}</Table.Cell>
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
									<DropdownMenu.Item icon={iconRefresh}>Restart</DropdownMenu.Item>
									<DropdownMenu.Item icon={iconConsole}>Open console</DropdownMenu.Item>
									<DropdownMenu.Separator />
									<DropdownMenu.Item icon={iconDelete} variant="danger">Remove</DropdownMenu.Item>
								</DropdownMenu.Content>
							</DropdownMenu.Root>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
</div>

<style>
	.app {
		container-type: inline-size;
		inline-size: 100%;
		overflow: clip;
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
	}

	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		padding: var(--palta-space-4) var(--palta-space-5) var(--palta-space-5);
	}

	/* The table's text lines up with the header's; its cells carry 12px of padding. */
	.body :global(.palta-table-container) {
		margin-inline: calc(-1 * var(--palta-space-3));
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.select {
		inline-size: 9rem;
	}

	.count {
		margin-inline-start: auto;
		color: var(--palta-color-content-secondary);
		font-variant-numeric: tabular-nums;
	}

	.body :global(.secondary) {
		color: var(--palta-color-content-secondary);
	}

	/* 16px at the sides under 32rem, as in the page header. */
	@container (inline-size < 32rem) {
		.body {
			padding-inline: var(--palta-space-4);
		}
	}

	@container (inline-size < 36rem) {
		.body :global(.wide-only) {
			display: none;
		}
	}
</style>
