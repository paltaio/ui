<!--
Hosts in a table that stacks below 600px. "Add a host" adds a row created with `enter`, which
grows in or, where the browser cannot grow it to its automatic height, fades in at its full height.
-->
<script lang="ts">
	import { Button, Table } from '#lib';
	import { iconPlus } from '#lib/icons/index.js';
	import { formatSize, formatUptime, hostsWithIds } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	let { label }: { label: string } = $props();

	const id = $props.id();
	/** The hosts listed before any is added. */
	const initialCount = 3;

	let shown = $state(initialCount);
	const hosts = $derived(hostsWithIds.slice(0, shown));
</script>

<div class="added">
	<div class="bar">
		<h3 {id}>{label}</h3>
		<Button
			size="sm"
			icon={iconPlus}
			disabled={shown >= hostsWithIds.length}
			onclick={() => (shown += 1)}
		>
			Add a host
		</Button>
	</div>
	<Table.Root aria-labelledby={id} stack>
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head type="number">Size</Table.Head>
				<Table.Head type="number">Uptime</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts as host, index (host.id)}
				<Table.Row enter={index >= initialCount}>
					<Table.Cell stack="title">{host.name}</Table.Cell>
					<Table.Cell stack="state"><HostStatus status={host.status} /></Table.Cell>
					<Table.Cell stack="fact" label="Region">{host.region}</Table.Cell>
					<Table.Cell stack="fact" label="Size" type="number">{formatSize(host.size)}</Table.Cell>
					<Table.Cell stack="line" label="Uptime" type="number">
						{formatUptime(host.uptime)}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.added {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-3);
	}

	h3 {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-weight: var(--palta-weight-medium);
	}
</style>
