<script lang="ts" module>
	export const long = 'build-runner-for-the-nightly-release-pipeline';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { iconMore } from '../../icons/index.js';
	import type { BadgeTone } from '../badge/types.js';
	import Button from '../button/Button.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import * as Table from './index.js';
	import type { TableAlign, TableDensity, TableSort, TableVariant } from './types.js';

	type Column = 'name' | 'region' | 'size';

	let {
		rows = 6,
		density,
		variant,
		stickyHeader = false,
		sorts = {},
		onSort,
		selected = [],
		regionColumn = true,
		longName = false,
		bounded = false,
		width,
		actions = true,
		enter = false,
		panel,
		reducedMotion = false,
		theme
	}: {
		rows?: number;
		density?: TableDensity;
		variant?: TableVariant;
		/** `null` leaves `stickyHeader` unset, so the table takes its default. */
		stickyHeader?: boolean | null;
		sorts?: Partial<Record<Column, TableSort>>;
		onSort?: (column: Column) => void;
		/** Names of the hosts selected at the start. */
		selected?: string[];
		regionColumn?: boolean;
		/** Gives the first host a name longer than the name column. */
		longName?: boolean;
		/** Gives the scroll container a fixed height. */
		bounded?: boolean;
		width?: string;
		/** Sets `actions` on the head and cells of the Actions column. */
		actions?: boolean;
		/** Sets `enter` on each body row as it is created. */
		enter?: boolean;
		/** Sets `--palta-duration-panel` around the table. */
		panel?: string;
		/** Sets `data-rm` around the table. */
		reducedMotion?: boolean;
		theme?: string;
	} = $props();

	const statuses: [BadgeTone, string][] = [
		['success', 'Running'],
		['warning', 'Degraded'],
		['danger', 'Stopped']
	];
	const regions = ['eu-west', 'us-east', 'ap-south'];

	const hosts = $derived(
		Array.from({ length: rows }, (_, index) => ({
			name: index === 0 && longName ? long : `host-${String(index + 1).padStart(2, '0')}`,
			region: regions[index % regions.length],
			status: statuses[index % statuses.length],
			size: (index + 1) * 12.5
		}))
	);

	const picked = new SvelteSet<string>(untrack(() => selected));
	const all = $derived(hosts.length > 0 && hosts.every((host) => picked.has(host.name)));
	const some = $derived(!all && hosts.some((host) => picked.has(host.name)));

	const columns = $derived(
		(
			[
				['name', 'Name', 'start'],
				['region', 'Region', 'start'],
				['size', 'Size', 'end']
			] as [Column, string, TableAlign][]
		).filter(([column]) => regionColumn || column !== 'region')
	);
</script>

{#snippet head(column: Column)}
	{const found = $derived(columns.find(([key]) => key === column))}
	{#if found}
		<Table.Head
			align={found[2]}
			sort={sorts[column]}
			onSort={onSort ? () => onSort(column) : undefined}>{found[1]}</Table.Head
		>
	{/if}
{/snippet}

<input aria-label="Start" />

<div
	data-testid="frame"
	data-theme={theme}
	data-rm={reducedMotion ? '' : undefined}
	style:inline-size={width}
	style:--palta-duration-panel={panel}
	style:padding="var(--palta-space-4)"
	style:background-color="var(--palta-color-surface-canvas)"
>
	<Table.Root
		id="hosts"
		{density}
		{variant}
		stickyHeader={stickyHeader ?? undefined}
		containerClass={bounded ? 'bounded' : undefined}
	>
		<Table.Caption>Hosts</Table.Caption>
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
				{@render head('name')}
				{@render head('region')}
				<Table.Head>Status</Table.Head>
				{@render head('size')}
				<Table.Head {actions}>Actions</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts as host (host.name)}
				<Table.Row selected={picked.has(host.name)} {enter} data-testid={host.name}>
					<Table.Cell>
						<Checkbox
							aria-label={`Select ${host.name}`}
							checked={picked.has(host.name)}
							onCheckedChange={(on) => (on ? picked.add(host.name) : picked.delete(host.name))}
						/>
					</Table.Cell>
					<Table.Cell style="max-inline-size: calc(var(--palta-space-12) * 3)"
						>{host.name}</Table.Cell
					>
					{#if regionColumn}
						<Table.Cell>{host.region}</Table.Cell>
					{/if}
					<Table.Cell>
						<StatusBadge status={host.status[0]}>{host.status[1]}</StatusBadge>
					</Table.Cell>
					<Table.Cell align="end">{host.size.toFixed(1)} GB</Table.Cell>
					<Table.Cell {actions}>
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
								<DropdownMenu.Item>Restart</DropdownMenu.Item>
								<DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</Table.Cell>
				</Table.Row>
			{:else}
				<Table.Empty data-testid="empty">
					<p>No hosts match the filter.</p>
					<Button>Clear filter</Button>
				</Table.Empty>
			{/each}
		</Table.Body>
		<Table.Footer>
			<Table.Row>
				<Table.Cell colspan={columns.length + 1}>{hosts.length} hosts</Table.Cell>
				<Table.Cell align="end">
					{hosts.reduce((sum, host) => sum + host.size, 0).toFixed(1)} GB
				</Table.Cell>
				<Table.Cell />
			</Table.Row>
		</Table.Footer>
	</Table.Root>
</div>

<style>
	:global(.bounded) {
		block-size: calc(var(--palta-space-12) * 5);
	}
</style>
