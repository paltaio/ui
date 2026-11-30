<!--
A table of hosts, "Hosts", in a flat `Card.Root`, and beside the card a plain table with a sticky
header, "Outside". With `outer` both sit in a surface card.
-->
<script lang="ts">
	import { Card, Table } from '#lib';
	import type { TableStickyHeader, TableVariant } from '#lib';

	let {
		outer = false,
		variant,
		stickyHeader
	}: {
		outer?: boolean;
		variant?: TableVariant;
		stickyHeader?: TableStickyHeader;
	} = $props();
</script>

{#snippet table(name: string, variant?: TableVariant, stickyHeader?: TableStickyHeader)}
	<Table.Root aria-label={name} {variant} {stickyHeader}>
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Region</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			<Table.Row>
				<Table.Cell>host-01</Table.Cell>
				<Table.Cell>eu-west</Table.Cell>
			</Table.Row>
		</Table.Body>
	</Table.Root>
{/snippet}

{#snippet tables()}
	<Card.Root variant="flat">
		<Card.Section padding="none">{@render table('Hosts', variant, stickyHeader)}</Card.Section>
	</Card.Root>
	{@render table('Outside', 'plain', true)}
{/snippet}

{#if outer}
	<Card.Root>
		<Card.Section padding="none">{@render tables()}</Card.Section>
	</Card.Root>
{:else}
	{@render tables()}
{/if}
