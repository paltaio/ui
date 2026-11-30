<!--
Recent runs in a plain table on the canvas. The chevron at the end of a row opens the end of its
log and two facts under it; two runs start open.
-->
<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { CodeBlock, StatusBadge, Table } from '#lib';
	import { runs } from './runs.js';

	const open = new SvelteSet(['run-1041', 'run-1039']);
</script>

<div class="runs">
	<Table.Root aria-label="Recent runs" variant="plain" stack>
		<Table.Header>
			<Table.Row>
				<Table.Head>Job</Table.Head>
				<Table.Head>Result</Table.Head>
				<Table.Head type="time">Started</Table.Head>
				<Table.Head type="number">Duration</Table.Head>
				<Table.Head type="id">Run</Table.Head>
				<Table.Head actions>Details</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each runs as run (run.id)}
				<Table.Row
					expanded={open.has(run.id)}
					onExpandedChange={(expanded) => (expanded ? open.add(run.id) : open.delete(run.id))}
				>
					{#snippet detail()}
						<div class="detail">
							<dl>
								<div>
									<dt>Host</dt>
									<dd>{run.host}</dd>
								</div>
								<div>
									<dt>Exit code</dt>
									<dd>{run.exit}</dd>
								</div>
							</dl>
							<CodeBlock code={run.log.join('\n')} copy={false} wrap />
						</div>
					{/snippet}
					<Table.Cell stack="title">{run.job}</Table.Cell>
					<Table.Cell stack="state">
						<StatusBadge status={run.tone}>{run.result}</StatusBadge>
					</Table.Cell>
					<Table.Cell stack="fact" label="Started" type="time">{run.started}</Table.Cell>
					<Table.Cell stack="fact" label="Duration" type="number">{run.duration}</Table.Cell>
					<Table.Cell stack="line" label="Run" type="id">{run.id}</Table.Cell>
					<Table.Cell><Table.Expand label={`Details of ${run.id}`} /></Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

<style>
	.runs {
		inline-size: 100%;
	}

	.detail {
		display: grid;
		gap: var(--palta-space-2);
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-1) var(--palta-space-6);
		margin: 0;
	}

	dl > div {
		display: flex;
		gap: var(--palta-space-2);
	}

	dt {
		color: var(--palta-color-content-tertiary);
	}

	dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}
</style>
