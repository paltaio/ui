<!-- The servers of an admin page in a plain table, at the inset of the page header above it. -->
<script lang="ts">
	import { Table } from '#lib';

	const servers = [
		{ name: 'build-01', region: 'eu-west', jobs: 4 },
		{ name: 'build-02', region: 'eu-west', jobs: 2 },
		{ name: 'runner-us-east', region: 'us-east', jobs: 7 }
	];
</script>

<div class="table-body">
	<div class="table-inset">
		<Table.Root aria-label="Servers" variant="plain">
			<Table.Header>
				<Table.Row>
					<Table.Head>Name</Table.Head>
					<Table.Head>Region</Table.Head>
					<Table.Head align="end">Jobs</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each servers as server (server.name)}
					<Table.Row>
						<Table.Cell>{server.name}</Table.Cell>
						<Table.Cell>{server.region}</Table.Cell>
						<Table.Cell align="end">{server.jobs}</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
</div>

<style>
	/*
	 * The table's text on the header's text edge, at the header's inset. The row tiles reach
	 * `--palta-space-3` past the text, so the space under the last row matches the space beside it.
	 */
	.table-body {
		container-type: inline-size;
	}

	.table-inset {
		--inset: var(--palta-page-header-inset, var(--palta-space-5));

		padding-inline: var(--inset);
		padding-block-end: calc(var(--inset) - var(--palta-space-3));
	}

	@container (inline-size < 32rem) {
		.table-inset {
			--inset: var(--palta-space-4);
		}
	}
</style>
