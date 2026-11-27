<!--
@component
The tabs of a run, with Signals selected, in a line list that scrolls when it does not fit. A
switch adds counts as if they arrived after the page loaded, and another holds the example at
240px.
-->
<script lang="ts">
	import { Switch, Tabs } from '#lib';

	let value = $state('signals');
	let counts = $state(false);
	let narrow = $state(false);

	const tabs = [
		{ value: 'log', label: 'Log', text: 'Output of the run, newest line last.' },
		{ value: 'io', label: 'Input and result', text: "The run's input and its result." },
		{ value: 'children', label: 'Child runs', count: 3, text: 'Runs this run started.' },
		{ value: 'sessions', label: 'Sessions', count: 2, text: 'Sessions the run opened.' },
		{ value: 'signals', label: 'Signals', count: 1, text: 'Events the run reported.' },
		{ value: 'requests', label: 'Requests', count: 299, text: 'Requests the run sent.' },
		{ value: 'screenshots', label: 'Screenshots', count: 14, text: 'Screenshots the run took.' }
	];
</script>

<div class={['narrow-list', narrow && 'narrow']}>
	<div class="options">
		<label class="option">
			<Switch size="sm" bind:checked={counts} />
			Counts
		</label>
		<label class="option">
			<Switch size="sm" bind:checked={narrow} />
			Narrow
		</label>
	</div>

	<Tabs.Root bind:value>
		<Tabs.List aria-label="Run">
			{#each tabs as tab (tab.value)}
				<Tabs.Trigger value={tab.value} count={counts ? tab.count : undefined}>
					{tab.label}
				</Tabs.Trigger>
			{/each}
		</Tabs.List>
		{#each tabs as tab (tab.value)}
			<Tabs.Content value={tab.value}>
				<p class="summary">{tab.text}</p>
			</Tabs.Content>
		{/each}
	</Tabs.Root>
</div>

<style>
	.narrow-list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		inline-size: 100%;
	}

	.narrow-list.narrow {
		inline-size: calc(var(--palta-space-12) * 5);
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

	.summary {
		padding-block: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
