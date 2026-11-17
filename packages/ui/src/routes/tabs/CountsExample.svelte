<!--
@component
Run history tabs with counts and a dot in the line, segmented and glide looks. Buttons add a run
and new output, a switch holds the counts back as if they were loading, and the line tabs show
again in right-to-left text. Opening Logs clears its dot.
-->
<script lang="ts">
	import { Button, Config, Switch, Tabs } from '#lib';
	import { formatCount } from '#lib/format/count.js';

	type List = 'line' | 'glide' | 'rtl';

	const counts = $state({ runs: 12, queue: 3, failed: 0, artifacts: 1204 });
	let logsNew = $state(true);
	let loaded = $state(true);
	const selected: Record<List, string> = $state({ line: 'runs', glide: 'runs', rtl: 'runs' });
	let issues = $state('open');

	const panels = [
		{ value: 'runs', text: 'Runs started in the last 7 days.' },
		{ value: 'queue', text: 'Runs waiting for a free worker.' },
		{ value: 'failed', text: 'No failed runs.' },
		{ value: 'logs', text: 'Output of the latest run.' },
		{ value: 'artifacts', text: 'Files the runs uploaded.' }
	];

	/** The locale each list shows its counts in, which the words of Queue use too. */
	const locales: Record<List, string> = { line: 'en', glide: 'en', rtl: 'ar' };

	/** A count, or nothing while the counts load. */
	const shown = (count: number) => (loaded ? count : undefined);

	function select(list: List, value: string) {
		selected[list] = value;
		if (value === 'logs') logsNew = false;
	}

	function newRun() {
		counts.runs += 1;
		counts.queue += 1;
	}
</script>

{#snippet history(list: List, label: string)}
	<Tabs.Root value={selected[list]} onValueChange={(value) => select(list, value)}>
		<Tabs.List
			variant={list === 'glide' ? 'glide' : 'line'}
			size={list === 'glide' ? 'sm' : 'md'}
			aria-label={label}
		>
			<Tabs.Trigger value="runs" count={shown(counts.runs)}>Runs</Tabs.Trigger>
			<Tabs.Trigger
				value="queue"
				count={shown(counts.queue)}
				markLabel={`${formatCount(counts.queue, locales[list])} waiting`}
			>
				Queue
			</Tabs.Trigger>
			<Tabs.Trigger value="failed" count={shown(counts.failed)}>Failed</Tabs.Trigger>
			<Tabs.Trigger value="logs" dot={logsNew}>Logs</Tabs.Trigger>
			<Tabs.Trigger value="artifacts" count={shown(counts.artifacts)}>Artifacts</Tabs.Trigger>
		</Tabs.List>
		{#each panels as { value, text } (value)}
			<Tabs.Content {value}>
				<p class="summary">{text}</p>
			</Tabs.Content>
		{/each}
	</Tabs.Root>
{/snippet}

<div class="counts">
	{@render history('line', 'Run history')}

	<Tabs.Root bind:value={issues}>
		<Tabs.List variant="segmented" size="sm" aria-label="Issues">
			<Tabs.Trigger value="open" count={shown(12)}>Open</Tabs.Trigger>
			<Tabs.Trigger value="closed" count={shown(340)}>Closed</Tabs.Trigger>
			<Tabs.Trigger value="all">All</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="open"><p class="summary">Issues still open.</p></Tabs.Content>
		<Tabs.Content value="closed"><p class="summary">Issues closed this year.</p></Tabs.Content>
		<Tabs.Content value="all"><p class="summary">Every issue.</p></Tabs.Content>
	</Tabs.Root>

	{@render history('glide', 'Run history, glide')}

	<div class="options">
		<Button size="sm" onclick={newRun}>New run</Button>
		<Button size="sm" onclick={() => (logsNew = true)}>New output</Button>
		<label class="option">
			<Switch size="sm" bind:checked={loaded} />
			Counts loaded
		</label>
	</div>

	<p class="caption">Right to left</p>
	<Config dir="rtl" locale={locales.rtl}>
		<div dir="rtl">
			{@render history('rtl', 'Run history, right to left')}
		</div>
	</Config>
</div>

<style>
	.counts {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: 100%;
	}

	.summary {
		padding-block: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.options {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3);
	}

	.option {
		display: inline-flex;
		align-items: center;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.caption {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
