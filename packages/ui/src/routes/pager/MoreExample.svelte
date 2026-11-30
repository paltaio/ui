<!--
A table that loads five more events below the ones shown, or fails to. The rows of each load
grow in, and the pager moves down with them. The error opens above the table, which moves down as
it opens.
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button, Callout, Collapsible, Field, Pager, Switch, Table } from '#lib';
	import { events } from './data.js';

	const size = 5;

	let shown = $state(size);
	let loading = $state(false);
	let status = $state('');
	let failed = $state(false);
	let fail = $state(false);
	let slow = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const rows = $derived(events.slice(0, shown));

	/** Loads the next events after a delay, or fails when "Fail the next load" is on by then. */
	function more() {
		clearTimeout(timer);
		loading = true;
		timer = setTimeout(
			() => {
				if (fail) {
					fail = false;
					failed = true;
					status = '';
				} else {
					const added = Math.min(size, events.length - shown);
					shown += added;
					failed = false;
					status = `${added} more loaded`;
				}
				loading = false;
			},
			slow ? 3000 : 300
		);
	}

	onDestroy(() => clearTimeout(timer));
</script>

<div class="demo">
	<div>
		<Collapsible.Root open={failed}>
			<Collapsible.Content hiddenUntilFound={false}>
				<div class="error">
					<Callout tone="danger" alert>Could not load more events.</Callout>
				</div>
			</Collapsible.Content>
		</Collapsible.Root>
		<Table.Root aria-label="Events" class="events" variant="plain">
			<Table.Header>
				<Table.Row>
					<Table.Head class="time-column">Time</Table.Head>
					<Table.Head class="wide-only source-column">Source</Table.Head>
					<Table.Head>Message</Table.Head>
					<Table.Head actions class="actions-column">Actions</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each rows as event, index (event.id)}
					<Table.Row enter={index >= size}>
						<Table.Cell class="time">{event.time}</Table.Cell>
						<Table.Cell class="secondary wide-only">{event.source}</Table.Cell>
						<Table.Cell title={event.message}>{event.message}</Table.Cell>
						<Table.Cell actions>
							<Button size="sm" variant="ghost">Details</Button>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
	<Pager
		mode="append"
		hasNext={shown < events.length}
		onNext={more}
		{loading}
		{status}
		aria-label="Pages of events"
	/>
	<div class="bar">
		<p id="pager-more-status" class="status">{status}</p>
		<div class="switches">
			<Field label="Fail the next load">
				{#snippet child({ props })}
					<Switch {...props} bind:checked={fail} />
				{/snippet}
			</Field>
			<Field label="Slow loads">
				{#snippet child({ props })}
					<Switch {...props} bind:checked={slow} />
				{/snippet}
			</Field>
		</div>
	</div>
</div>

<style>
	.demo {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	/* The error's gap to the table is inside the content that opens, so a closed error leaves none. */
	.error {
		padding-block-end: var(--palta-space-3);
	}

	/*
	 * Column widths that do not follow the rows, so loaded rows move no column. The message takes
	 * the rest.
	 */
	.demo :global(.events) {
		table-layout: fixed;
	}

	.demo :global(.time-column),
	.demo :global(.actions-column) {
		inline-size: 6rem;
	}

	.demo :global(.source-column) {
		inline-size: 8rem;
	}

	.demo :global(.time) {
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
	}

	.demo :global(.secondary) {
		color: var(--palta-color-content-secondary);
	}

	/* Narrow, the message takes the room of the source column. */
	@media (width < 48rem) {
		.demo :global(.wide-only) {
			display: none;
		}
	}

	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-2) var(--palta-space-4);
	}

	.switches {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2) var(--palta-space-4);
	}

	/* As tall as a line and as wide as the longest status, so a new status never rewraps the bar. */
	.status {
		margin: 0;
		min-inline-size: 8rem;
		min-block-size: var(--palta-leading-body);
		color: var(--palta-color-content-secondary);
		font-variant-numeric: tabular-nums;
	}
</style>
