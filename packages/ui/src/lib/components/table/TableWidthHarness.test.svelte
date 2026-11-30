<!--
A table of jobs in a box `box` wide. With `few` it has a name and a count column only; otherwise
a name, a description that wraps to two lines, a start time, a count, an id, and a score: a
number column set at the start edge. Rows are `job-1` to `job-3` by test id.
-->
<script lang="ts" module>
	export const longWord = 'reconfigurationofthereplicationtopology';
	export const longText =
		'Rebuilds the search index of every tenant from the nightly snapshot, then compares the document counts with the primary, reports each tenant that differs by more than one percent, and keeps the old index until the new one has served a full day of queries without errors';
</script>

<script lang="ts">
	import { Table } from '#lib';
	import type { TableDensity, TableVariant, TableWidth } from '#lib';

	let {
		box = '800px',
		width,
		variant,
		stack = false,
		density,
		few = false,
		description = longText,
		nameFloor,
		descriptionFloor
	}: {
		/** Inline size of the box around the table. */
		box?: string;
		width?: TableWidth;
		variant?: TableVariant;
		stack?: boolean;
		density?: TableDensity;
		few?: boolean;
		/** The description of the first job. */
		description?: string;
		/** `minWidth` of the name head. */
		nameFloor?: string;
		/** `minWidth` of the description head. */
		descriptionFloor?: string;
	} = $props();

	const jobs = ['job-1', 'job-2', 'job-3'];
</script>

<div data-testid="box" style:inline-size={box}>
	<Table.Root aria-label="Jobs" {width} {variant} {stack} {density}>
		<Table.Header>
			<Table.Row>
				<Table.Head minWidth={nameFloor} sort="none" onSort={() => {}}>Name</Table.Head>
				{#if !few}
					<Table.Head minWidth={descriptionFloor}>Description</Table.Head>
					<Table.Head type="time">Started</Table.Head>
				{/if}
				<Table.Head type="number" sort="none" onSort={() => {}}>Count</Table.Head>
				{#if !few}
					<Table.Head type="id">ID</Table.Head>
					<Table.Head type="number" align="start">Score</Table.Head>
				{/if}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each jobs as job, index (job)}
				<Table.Row data-testid={job}>
					<Table.Cell stack="title">{job}</Table.Cell>
					{#if !few}
						<Table.Cell lines={2}>{index === 0 ? description : 'Prunes old snapshots'}</Table.Cell>
						<Table.Cell type="time">08:1{index}</Table.Cell>
					{/if}
					<Table.Cell stack="fact" label="Count" type="number">{(index + 1) * 120}</Table.Cell>
					{#if !few}
						<Table.Cell type="id">9c2e-{index}</Table.Cell>
						<Table.Cell type="number" align="start">{index + 7}</Table.Cell>
					{/if}
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>
