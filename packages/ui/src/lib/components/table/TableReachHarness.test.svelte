<!--
The plain table "Hosts", rows `host-01` to `host-03` by test id, placed as `end` says:
- `wrapper`: in a `div` that ends a surface Card's `md` section;
- `column`: in a `div` followed by a paragraph, both in a `div` that ends the section;
- `footer`: with a `Table.Footer`, ending the section;
- `stack`: a `stack` table ending the section, in a card wide enough that it does not stack;
- `nested`: outside any Card, in the one cell of a plain table "Outer" whose container's class
  sets `--palta-table-reach-end`.
The Card is `card`.
-->
<script lang="ts">
	import { Card, Table } from '#lib';

	let { end }: { end: 'wrapper' | 'column' | 'footer' | 'stack' | 'nested' } = $props();

	const hosts = ['host-01', 'host-02', 'host-03'];
</script>

{#snippet table()}
	<Table.Root aria-label="Hosts" variant="plain" stack={end === 'stack'}>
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
		{#if end === 'footer'}
			<Table.Footer>
				<Table.Row>
					<Table.Cell>3 hosts</Table.Cell>
					<Table.Cell />
				</Table.Row>
			</Table.Footer>
		{/if}
	</Table.Root>
{/snippet}

{#if end === 'nested'}
	<div class="column">
		<Table.Root aria-label="Outer" variant="plain" containerClass="reach">
			<Table.Body>
				<Table.Row>
					<Table.Cell>{@render table()}</Table.Cell>
				</Table.Row>
			</Table.Body>
		</Table.Root>
	</div>
{:else}
	<div class={['column', { wide: end === 'stack' }]}>
		<Card.Root data-testid="card">
			<Card.Header>
				<Card.Title level={3}>Hosts</Card.Title>
			</Card.Header>
			<Card.Section>
				{#if end === 'wrapper'}
					<div>{@render table()}</div>
				{:else if end === 'column'}
					<div>
						<div>{@render table()}</div>
						<p>Hosts in the pool.</p>
					</div>
				{:else}
					{@render table()}
				{/if}
			</Card.Section>
		</Card.Root>
	</div>
{/if}

<style>
	.column {
		inline-size: 480px;
		padding: var(--palta-space-6);
	}

	.wide {
		inline-size: 760px;
	}

	.column :global(.reach) {
		--palta-table-reach-end: var(--palta-space-3);
	}
</style>
