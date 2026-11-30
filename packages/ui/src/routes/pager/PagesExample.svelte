<!--
A table paged in place, five hosts a page, with a host count control that keeps the current
offset. The table keeps a full page's height, so a short page leaves the pager in place.
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Field, Pager, RadioGroup, Switch, Table } from '#lib';
	import { hosts } from './data.js';

	const size = 5;
	const counts = ['4', '8', '12'];

	let count = $state('12');
	let offset = $state(0);
	let loading = $state(false);
	let slow = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const available = $derived(hosts.slice(0, Number(count)));
	const rows = $derived(available.slice(offset, offset + size));
	const status = $derived(
		rows.length > 0 ? `Rows ${offset + 1} to ${offset + rows.length}` : 'No rows'
	);

	/** Shows the page that starts at `to` after a delay. A newer press drops the load in flight. */
	function load(to: number) {
		clearTimeout(timer);
		loading = true;
		timer = setTimeout(
			() => {
				offset = to;
				loading = false;
			},
			slow ? 3000 : 300
		);
	}

	onDestroy(() => clearTimeout(timer));
</script>

<div class="demo">
	<Table.Root aria-label="Hosts" class="hosts" containerClass="page" variant="plain">
		<Table.Caption>Hosts</Table.Caption>
		<Table.Header>
			<Table.Row>
				<Table.Head class="name-column">Name</Table.Head>
				<Table.Head class="region-column">Region</Table.Head>
				<Table.Head>Address</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each rows as host (host.name)}
				<Table.Row>
					<Table.Cell>{host.name}</Table.Cell>
					<Table.Cell class="secondary">{host.region}</Table.Cell>
					<Table.Cell class="secondary">{host.address}</Table.Cell>
				</Table.Row>
			{:else}
				<Table.Empty>
					<p>No hosts</p>
				</Table.Empty>
			{/each}
		</Table.Body>
	</Table.Root>
	<Pager
		hasNext={offset + size < available.length}
		hasFirst={offset > 0}
		onNext={() => load(offset + size)}
		onFirst={() => load(0)}
		{loading}
		{status}
		aria-label="Pages of hosts"
	/>
	<div class="bar">
		<p id="pager-pages-status" class="status">{status}</p>
		<div class="controls">
			<Field label="Hosts in the list">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} bind:value={count} variant="segmented" size="sm">
						{#each counts as value (value)}
							<RadioGroup.Item {value}>{value}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
			<Field label="Slow loads">
				{#snippet child({ props })}
					<Switch {...props} bind:checked={slow} />
				{/snippet}
			</Field>
		</div>
	</div>
</div>

<style>
	.demo {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	/* The caption with its space above and below, the header row and five body rows. */
	.demo :global(.page) {
		min-block-size: calc(
			var(--palta-focus-width) + var(--palta-focus-offset) + var(--palta-leading-small) +
				var(--palta-space-2) + var(--palta-control-md) + 5 * var(--palta-table-body-row-h)
		);
	}

	/* Column widths that do not follow the rows, so a page change moves no column. */
	.demo :global(.hosts) {
		table-layout: fixed;
	}

	.demo :global(.name-column) {
		inline-size: 40%;
	}

	.demo :global(.region-column) {
		inline-size: 25%;
	}

	.demo :global(.secondary) {
		color: var(--palta-color-content-secondary);
		font-variant-numeric: tabular-nums;
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-2) var(--palta-space-4);
	}

	/* Fields line up at their bottom edge, so the switch sits beside the segmented control. */
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: var(--palta-space-2) var(--palta-space-4);
	}

	/* As wide as the longest status, so a new status never rewraps the bar. */
	.status {
		min-inline-size: 8rem;
		color: var(--palta-color-content-secondary);
		font-variant-numeric: tabular-nums;
	}

	p {
		margin: 0;
	}
</style>
