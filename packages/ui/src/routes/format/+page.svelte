<script lang="ts">
	import {
		Card,
		Config,
		formatBytes,
		formatCost,
		formatCount,
		formatDay,
		formatDuration,
		formatDurationLong,
		formatElapsed,
		Table,
		Time
	} from '#lib';
	import { untrack, type Snippet } from 'svelte';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import type { PageProps } from './$types.js';
	import { Clock } from './clock.svelte.js';

	let { data }: PageProps = $props();

	const second = 1000;
	const minute = 60 * second;
	const hour = 60 * minute;
	const day = 24 * hour;

	const events = [
		{ label: 'Deploy finished', ago: 20 * second },
		{ label: 'Tests passed', ago: 3 * minute },
		{ label: 'Branch pushed', ago: 2 * hour },
		{ label: 'Session started', ago: 30 * hour },
		{ label: 'Build cached', ago: 47 * hour },
		{ label: 'Review requested', ago: 3 * day },
		{ label: 'Release tagged', ago: 40 * day },
		{ label: 'Repository created', ago: 400 * day },
		{ label: 'Next backup', ago: -5 * minute }
	];

	const locales = ['en', 'es-CL', 'de', 'ja'];

	const clock = new Clock(untrack(() => data.now));
	const seconds = new Clock(
		untrack(() => data.now),
		second
	);

	const backups = [
		{ name: 'db-nightly', ago: 3 * hour, took: 252_000 },
		{ name: 'web-assets', ago: 47 * hour, took: 3_780_000 },
		{ name: 'archive', ago: 3 * day, took: 187_200_000 },
		{ name: 'logs-hourly', ago: 252_000, took: undefined }
	];

	/** Earlier events: days before today, and minutes after that day's UTC midnight. */
	const earlier = [
		{ label: 'Backup finished', days: 1, minutes: 19 * 60 + 40 },
		{ label: 'Restore finished', days: 1, minutes: 8 * 60 + 15 },
		{ label: 'Backup failed', days: 4, minutes: 14 * 60 + 5 },
		{ label: 'Backup finished', days: 4, minutes: 9 * 60 + 30 },
		{ label: 'Restore started', days: 4, minutes: 2 * 60 + 10 },
		{ label: 'Backup finished', days: 9, minutes: 18 * 60 + 20 },
		{ label: 'Restore finished', days: 9, minutes: 7 * 60 },
		{ label: 'Backup finished', days: 400, minutes: 21 * 60 },
		{ label: 'Restore finished', days: 400, minutes: 6 * 60 + 45 }
	];

	/** Consecutive events of one calendar day, keyed by the day's label. */
	const days = $derived.by(() => {
		const midnight = Math.floor(data.now / day) * day;
		// Today's two events fall between midnight and now, whatever time of day the page loads.
		const events = [
			{ label: 'Backup finished', at: midnight + ((data.now - midnight) * 2) / 3 },
			{ label: 'Restore started', at: midnight + (data.now - midnight) / 3 },
			...earlier.map((event) => ({
				label: event.label,
				at: midnight - event.days * day + event.minutes * minute
			}))
		];
		const groups: { label: string; at: number; events: { label: string; at: number }[] }[] = [];
		for (const event of events) {
			const label = formatDay(event.at, data.now, 'en', { timeZone: 'UTC' });
			const last = groups.at(-1);
			if (last?.label === label) last.events.push(event);
			else groups.push({ label, at: event.at, events: [event] });
		}
		return groups;
	});

	const turns = [
		{ input: 38_400, output: 2_100, cost: 0.0031 },
		{ input: 1_250_000, output: 48_200, cost: 1.274 },
		{ input: 912, output: 64, cost: 0.000004 }
	];
	const sizes = [512, 2048, 1_234_567, 3_500_000_000];
	const durations = [420, 12_400, 64_000, 3_900_000, 187_200_000];
</script>

{#snippet both(content: Snippet, flush = false)}
	<div class="both">
		{@render content()}
		<Card.Root>
			<Card.Section padding={flush ? 'none' : 'md'}>{@render content()}</Card.Section>
		</Card.Root>
	</div>
{/snippet}

{#snippet relativeTimes()}
	<Config now={data.now}>
		<dl class="rows">
			{#each events as event (event.label)}
				<dt>{event.label}</dt>
				<dd><Time value={data.now - event.ago} relative timeZone="UTC" /></dd>
			{/each}
		</dl>
	</Config>
{/snippet}

{#snippet localeTimes()}
	<dl class="rows">
		{#each locales as locale (locale)}
			<dt>{locale}</dt>
			<dd>
				<Config {locale} now={data.now}>
					<Time value={data.now - 2 * minute} relative timeZone="UTC" />,
					<Time value={data.now - 30 * hour} relative unitDisplay="long" timeZone="UTC" />,
					<Time value={data.now - 3 * day} relative timeZone="UTC" />
				</Config>
			</dd>
		{/each}
	</dl>
{/snippet}

{#snippet withClock()}
	<Config now={clock.now}>
		<p>Page opened <Time value={data.now} relative timeZone="UTC" /></p>
	</Config>
{/snippet}

{#snippet absoluteTime()}
	<p>
		<Time value={data.now} timeZone="UTC" />
		UTC
	</p>
{/snippet}

{#snippet table()}
	<Config now={data.now}>
		<Table.Root aria-label="Backups">
			<Table.Header>
				<Table.Row>
					<Table.Head>Name</Table.Head>
					<Table.Head>Started</Table.Head>
					<Table.Head align="end">Took</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each backups as backup (backup.name)}
					{const started = $derived(data.now - backup.ago)}
					<Table.Row>
						<Table.Cell>{backup.name}</Table.Cell>
						<Table.Cell><Time value={started} relative timeZone="UTC" /></Table.Cell>
						<Table.Cell align="end">
							{#if backup.took === undefined}
								<Config now={seconds.now}><Time start={started} /></Config>
							{:else}
								<Time start={started} end={started + backup.took} />
							{/if}
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</Config>
{/snippet}

{#snippet runningText()}
	<Config now={data.now}>
		<p>
			The last backup finished <Time value={data.now - 3 * hour} relative timeZone="UTC" /> and took <Time
				start={data.now - 3 * hour - 3_780_000}
				end={data.now - 3 * hour}
			/>. The next one starts <Time value={data.now + 5 * minute} relative timeZone="UTC" />.
		</p>
	</Config>
{/snippet}

{#snippet dayLabels()}
	<Config now={data.now}>
		<div class="days">
			{#each days as group (group.label)}
				<div class="day">
					<h3><Time value={group.at} day timeZone="UTC" /></h3>
					<ul>
						{#each group.events as event (`${event.label} ${event.at}`)}
							<li>
								<span>{event.label}</span>
								<Time value={event.at} timeZone="UTC" />
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</Config>
{/snippet}

{#snippet durationList()}
	<div class="durations">
		<dl class="rows numbers">
			{#each durations as duration (duration)}
				<dt>{formatCount(duration, 'en')} ms</dt>
				<dd>{formatDuration(duration, 'en')}</dd>
				<dd>{formatDurationLong(duration, 'en')}</dd>
				<dd>{formatElapsed(duration, 'en')}</dd>
			{/each}
		</dl>
	</div>
{/snippet}

<ComponentPage
	name="Format"
	imports={[
		'Time',
		'formatRelativeTime',
		'formatTime',
		'formatElapsed',
		'formatDay',
		'formatCount',
		'formatCost',
		'formatBytes',
		'formatDuration',
		'formatDurationLong'
	]}
>
	<Example title="Relative times" align="start">
		{@render both(relativeTimes)}
	</Example>

	<Example title="Locales" align="start">
		{@render both(localeTimes)}
	</Example>

	<Example title="With a clock" align="start">
		{@render both(withClock)}
	</Example>

	<Example title="Absolute time" align="start">
		{@render both(absoluteTime)}
	</Example>

	<Example title="Times in a table" align="start">
		{@render both(table, true)}
	</Example>

	<Example title="In running text" align="start">
		{@render both(runningText)}
	</Example>

	<Example title="Day labels" align="start">
		{@render both(dayLabels)}
	</Example>

	<Example title="Tokens and cost">
		<dl class="rows numbers">
			{#each turns as turn (turn.input)}
				<dt>{formatCost(turn.cost, 'USD', 'en')}</dt>
				<dd>
					{formatCount(turn.input, 'en', { compact: true })} in,
					{formatCount(turn.output, 'en', { compact: true })} out ({formatCount(
						turn.input + turn.output,
						'en'
					)} tokens)
				</dd>
			{/each}
		</dl>
	</Example>

	<Example title="Sizes">
		<dl class="rows numbers">
			{#each sizes as size (size)}
				<dt>{formatCount(size, 'en')} bytes</dt>
				<dd>{formatBytes(size, 'en')}</dd>
			{/each}
		</dl>
	</Example>

	<Example title="Durations" align="start">
		{@render both(durationList)}
	</Example>
</ComponentPage>

<style>
	.both {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: 100%;
	}

	.rows,
	p,
	.days {
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-body);
	}

	.rows {
		display: grid;
		grid-template-columns: max-content auto;
		gap: var(--palta-space-2) var(--palta-space-6);
		margin: 0;
	}

	.durations {
		container-type: inline-size;
	}

	.durations .rows {
		grid-template-columns: repeat(4, max-content);
	}

	.durations dd {
		white-space: nowrap;
	}

	dt {
		color: var(--palta-color-content-secondary);
	}

	.numbers dt {
		text-align: end;
		font-variant-numeric: tabular-nums;
	}

	dd {
		margin: 0;
	}

	p {
		margin: 0;
	}

	.days {
		display: grid;
		gap: var(--palta-space-4);
	}

	.day {
		display: grid;
		gap: var(--palta-space-2);
	}

	h3 {
		margin: 0;
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-strong);
	}

	ul {
		display: grid;
		gap: var(--palta-space-1);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--palta-space-1) var(--palta-space-4);
		max-inline-size: 24rem;
	}

	li > span {
		color: var(--palta-color-content-secondary);
	}

	@media (width < 48rem) {
		.rows {
			column-gap: var(--palta-space-4);
		}
	}

	/* Narrower than its four columns, each sample is its label over its three values. */
	@container (width < 30rem) {
		.durations .rows {
			grid-template-columns: max-content;
			row-gap: var(--palta-space-1);
		}

		.durations .numbers dt {
			text-align: start;
		}

		.durations dt:not(:first-child) {
			margin-block-start: var(--palta-space-3);
		}
	}
</style>
