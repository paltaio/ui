<!--
A table of hosts, "Hosts", with rows `host-01` to `host-03` by test id, in a `parent`:
- `box`: a 480px box, `box`, with 24px of padding;
- `card-none`, `card-md`: a surface Card, `card`, titled "Hosts", over a `none` or an `md` section;
- `flat-list`: a flat Card, `card`, titled "Hosts", over a `list` section;
- `nested`: the first body cell, `outer-cell`, of a table "Outer" in a surface Card's `none`
  section, which holds the table "Inner" in place of "Hosts".
`caption` gives the table a caption, "Hosts", with an `sm` button, "Filter", at its end. `button`
puts an `sm` button, "Open host-01" or "Open host-03", in the first or the last body row.
-->
<script lang="ts">
	import { Button, Card, Table } from '#lib';
	import type { TableDensity, TableVariant } from '#lib';

	let {
		parent = 'box',
		variant,
		density,
		caption = false,
		header = true,
		button
	}: {
		parent?: 'box' | 'card-none' | 'card-md' | 'flat-list' | 'nested';
		variant?: TableVariant;
		density?: TableDensity;
		caption?: boolean;
		header?: boolean;
		button?: 'first' | 'last';
	} = $props();

	const hosts = ['host-01', 'host-02', 'host-03'];
	const target = $derived(button === 'first' ? 'host-01' : button === 'last' ? 'host-03' : null);
</script>

{#snippet table(name: string)}
	<Table.Root aria-label={name} {variant} {density}>
		{#if caption}
			<Table.Caption>
				<span class="caption-line">
					<span>Hosts</span>
					<Button size="sm" variant="ghost">Filter</Button>
				</span>
			</Table.Caption>
		{/if}
		{#if header}
			<Table.Header>
				<Table.Row>
					<Table.Head>Name</Table.Head>
					<Table.Head>Region</Table.Head>
					<Table.Head>Action</Table.Head>
				</Table.Row>
			</Table.Header>
		{/if}
		<Table.Body>
			{#each hosts as host (host)}
				<Table.Row data-testid={host}>
					<Table.Cell>{host}</Table.Cell>
					<Table.Cell>eu-west</Table.Cell>
					<Table.Cell>
						{#if host === target}
							<Button size="sm" variant="ghost">Open {host}</Button>
						{/if}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

<input aria-label="Start" />

{#if parent === 'box'}
	<div data-testid="box" class="column">{@render table('Hosts')}</div>
{:else if parent === 'nested'}
	<div class="column">
		<Card.Root>
			<Card.Section padding="none">
				<Table.Root aria-label="Outer" variant="plain">
					<Table.Body>
						<Table.Row>
							<Table.Cell data-testid="outer-cell">{@render table('Inner')}</Table.Cell>
						</Table.Row>
					</Table.Body>
				</Table.Root>
			</Card.Section>
		</Card.Root>
	</div>
{:else}
	<div class="column">
		<Card.Root variant={parent === 'flat-list' ? 'flat' : 'surface'} data-testid="card">
			<Card.Header>
				<Card.Title level={3}>Hosts</Card.Title>
			</Card.Header>
			<Card.Section
				padding={parent === 'card-none' ? 'none' : parent === 'flat-list' ? 'list' : 'md'}
			>
				{@render table('Hosts')}
			</Card.Section>
		</Card.Root>
	</div>
{/if}

<style>
	.column {
		inline-size: 480px;
		padding: var(--palta-space-6);
	}

	.caption-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-2);
	}
</style>
