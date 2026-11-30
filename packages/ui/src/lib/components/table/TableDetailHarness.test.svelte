<!--
A table of runs, `run-01` to `run-04` by test id, each with a details button in its first cell and
a detail with a log line and two facts. `run-01`'s `expanded` is bound to `first`; the other rows
start open when named in `expanded` and report changes to their own state.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { Table } from '#lib';
	import type { TableVariant } from '#lib';

	let {
		variant,
		selected = [],
		expanded = [],
		first = $bindable(false),
		onExpandedChange,
		refuse = false,
		wide = false,
		stray = false,
		reducedMotion = false,
		panel
	}: {
		variant?: TableVariant;
		/** Names of the selected runs. */
		selected?: string[];
		/** Names of the runs other than `run-01` whose details are open at the start. */
		expanded?: string[];
		/** Bound to `expanded` of `run-01`. */
		first?: boolean;
		/** `onExpandedChange` of `run-01`. */
		onExpandedChange?: (expanded: boolean) => void;
		/** Binds `run-01` to a getter and a setter that refuses every change. */
		refuse?: boolean;
		/** Puts a line far wider than the table in the detail of `run-03`. */
		wide?: boolean;
		/** Adds a row with a details button and no detail. */
		stray?: boolean;
		/** Sets `data-rm` around the table. */
		reducedMotion?: boolean;
		/** Sets `--palta-duration-panel` around the table. */
		panel?: string;
	} = $props();

	const runs = ['run-01', 'run-02', 'run-03', 'run-04'];
	const opened = new SvelteSet<string>(untrack(() => expanded));
</script>

{#snippet log(run: string)}
	<p>Step 3 of 5: upload the artifacts of {run}.</p>
	{#if wide && run === 'run-03'}
		<p data-testid="wide-line" style="inline-size: calc(var(--palta-space-12) * 40)">
			A log line far wider than the table.
		</p>
	{/if}
	<p>Runner: pool-2. Exit code: 0.</p>
{/snippet}

{#snippet cells(run: string, index: number)}
	<Table.Cell><Table.Expand label={`Details of ${run}`} /></Table.Cell>
	<Table.Cell>{run}</Table.Cell>
	<Table.Cell>Passed</Table.Cell>
	<Table.Cell type="time">08:{String(10 + index).padStart(2, '0')}</Table.Cell>
	<Table.Cell type="number">{index + 2}m 10s</Table.Cell>
{/snippet}

<div
	data-rm={reducedMotion ? '' : undefined}
	style:--palta-duration-panel={panel}
	style:padding="var(--palta-space-4)"
>
	<Table.Root aria-label="Runs" {variant}>
		<Table.Header>
			<Table.Row>
				<Table.Head>Details</Table.Head>
				<Table.Head>Run</Table.Head>
				<Table.Head>Result</Table.Head>
				<Table.Head type="time">Started</Table.Head>
				<Table.Head type="number">Duration</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each runs as run, index (run)}
				{#if index === 0 && refuse}
					<Table.Row
						bind:expanded={() => first, () => {}}
						selected={selected.includes(run)}
						data-testid={run}
					>
						{#snippet detail()}{@render log(run)}{/snippet}
						{@render cells(run, index)}
					</Table.Row>
				{:else if index === 0}
					<Table.Row
						bind:expanded={first}
						{onExpandedChange}
						selected={selected.includes(run)}
						data-testid={run}
					>
						{#snippet detail()}{@render log(run)}{/snippet}
						{@render cells(run, index)}
					</Table.Row>
				{:else}
					<Table.Row
						expanded={opened.has(run)}
						onExpandedChange={(open) => (open ? opened.add(run) : opened.delete(run))}
						selected={selected.includes(run)}
						data-testid={run}
					>
						{#snippet detail()}{@render log(run)}{/snippet}
						{@render cells(run, index)}
					</Table.Row>
				{/if}
			{/each}
			{#if stray}
				<Table.Row>
					{@render cells('run-05', 4)}
				</Table.Row>
			{/if}
		</Table.Body>
	</Table.Root>
</div>

<p data-testid="first">{first ? 'Open' : 'Closed'}</p>
