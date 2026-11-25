<!--
Backups named by links in their cells, each row with a danger-soft Delete: a card table, and a
plain one in a card.
-->
<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, Card, Checkbox, Table } from '#lib';

	const archives = [
		{ name: 'nightly-2026-11-17', size: '4.2 GB' },
		{ name: 'weekly-2026-11-16', size: '18.9 GB' },
		{ name: 'manual-2026-11-10', size: '1.1 GB' }
	];
	const archiveSelections = { card: new SvelteSet<string>(), plain: new SvelteSet<string>() };
</script>

{#snippet linkTable(label: string, selected: SvelteSet<string>)}
	<Table.Root aria-label={label}>
		<Table.Header>
			<Table.Row>
				<Table.Head>
					<Checkbox
						aria-label="Select all backups"
						checked={selected.size === archives.length}
						indeterminate={selected.size > 0 && selected.size < archives.length}
						onCheckedChange={(on) => {
							if (on) for (const archive of archives) selected.add(archive.name);
							else selected.clear();
						}}
					/>
				</Table.Head>
				<Table.Head>Name</Table.Head>
				<Table.Head align="end">Size</Table.Head>
				<Table.Head actions>Actions</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each archives as archive (archive.name)}
				<Table.Row selected={selected.has(archive.name)}>
					<Table.Cell>
						<Checkbox
							aria-label={`Select ${archive.name}`}
							checked={selected.has(archive.name)}
							onCheckedChange={(on) =>
								on ? selected.add(archive.name) : selected.delete(archive.name)}
						/>
					</Table.Cell>
					<Table.Cell>
						<a class="link" href="#backup-{archive.name}">{archive.name}</a>
					</Table.Cell>
					<Table.Cell align="end">{archive.size}</Table.Cell>
					<Table.Cell align="end">
						<Button size="sm" variant="danger-soft" aria-label={`Delete ${archive.name}`}>
							Delete
						</Button>
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{/snippet}

<div class="column">
	{@render linkTable('Backups', archiveSelections.card)}
	<Card.Root>
		<Card.Section padding="none">
			{@render linkTable('Backups in a card', archiveSelections.plain)}
		</Card.Section>
	</Card.Root>
</div>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.link {
		border-radius: var(--palta-radius-sm);
		color: var(--palta-color-link);
		text-decoration-line: underline;
		text-decoration-thickness: 1px;
		text-decoration-color: color-mix(in oklab, currentColor 45%, transparent);
		text-underline-offset: 0.2em;
		transition: text-decoration-color var(--palta-duration-hover) var(--palta-ease-standard);
	}

	.link:focus-visible {
		text-decoration-color: currentColor;
	}

	@media (hover: hover) {
		.link:hover {
			text-decoration-color: currentColor;
		}
	}
</style>
