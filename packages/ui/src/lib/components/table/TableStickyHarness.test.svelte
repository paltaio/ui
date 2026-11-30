<!--
A table of hosts, "Hosts", on the page canvas, in a flat card's `Card.Section` on the canvas or
inside a surface card, or in an open `Dialog.Content`.
`stickyTop` sets `--palta-table-sticky-top` around it.
-->
<script lang="ts">
	import { Card, Dialog, Table } from '#lib';
	import type { TableStickyHeader, TableVariant } from '#lib';

	let {
		surface = 'canvas',
		variant,
		stickyHeader,
		rows = 3,
		stickyTop
	}: {
		surface?: 'canvas' | 'flat' | 'flat-in-surface' | 'dialog';
		variant?: TableVariant;
		stickyHeader?: TableStickyHeader;
		rows?: number;
		stickyTop?: string;
	} = $props();

	const hosts = $derived(
		Array.from({ length: rows }, (_, index) => `host-${String(index + 1).padStart(2, '0')}`)
	);
</script>

{#snippet table()}
	<Table.Root aria-label="Hosts" {variant} {stickyHeader}>
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Region</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each hosts as host (host)}
				<Table.Row data-testid={host}>
					<Table.Cell>{host}</Table.Cell>
					<Table.Cell>eu-west</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

<div style:--palta-table-sticky-top={stickyTop}>
	{#if surface === 'dialog'}
		<Dialog.Root open>
			<Dialog.Trigger>Hosts</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Title>Hosts</Dialog.Title>
				{@render table()}
			</Dialog.Content>
		</Dialog.Root>
	{:else if surface === 'flat'}
		<Card.Root variant="flat">
			<Card.Section padding="none">{@render table()}</Card.Section>
		</Card.Root>
	{:else if surface === 'flat-in-surface'}
		<Card.Root>
			<Card.Section>
				<Card.Root variant="flat">
					<Card.Section padding="none">{@render table()}</Card.Section>
				</Card.Root>
			</Card.Section>
		</Card.Root>
	{:else}
		{@render table()}
	{/if}
</div>
