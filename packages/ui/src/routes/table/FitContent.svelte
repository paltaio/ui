<!--
A three-column table of storage pools that hugs its content, as a card and as plain on the
canvas, then the same two with `stack`.
-->
<script lang="ts">
	import { Table, type TableVariant } from '#lib';
	import { pools } from './pools.js';

	const tables: { id: string; title: string; variant: TableVariant; stack: boolean }[] = [
		{ id: 'card', title: 'Card', variant: 'card', stack: false },
		{ id: 'plain', title: 'Plain', variant: 'plain', stack: false },
		{ id: 'card-stack', title: 'Card with stack', variant: 'card', stack: true },
		{ id: 'plain-stack', title: 'Plain with stack', variant: 'plain', stack: true }
	];
	const uid = $props.id();
</script>

<div class="tables">
	{#each tables as table (table.id)}
		<div class={['table', table.stack && 'wide']}>
			<h3 id={`${uid}-${table.id}`}>{table.title}</h3>
			<Table.Root
				aria-labelledby={`${uid}-${table.id}`}
				width="content"
				variant={table.variant}
				stack={table.stack}
			>
				<Table.Header>
					<Table.Row>
						<Table.Head>Pool</Table.Head>
						<Table.Head>Regions</Table.Head>
						<Table.Head type="number">Nodes</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each pools as pool (pool.name)}
						<Table.Row>
							<Table.Cell stack="title">{pool.name}</Table.Cell>
							<Table.Cell stack="fact" label="Regions">{pool.regions.join(', ')}</Table.Cell>
							<Table.Cell stack="fact" label="Nodes" type="number">{pool.nodes}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/each}
</div>

<style>
	.tables {
		display: grid;
		inline-size: 100%;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		gap: var(--palta-space-6);
	}

	.table {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: var(--palta-space-2);
	}

	.wide {
		grid-column: 1 / -1;
	}

	h3 {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-weight: var(--palta-weight-medium);
	}
</style>
