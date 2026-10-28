<script lang="ts">
	import {
		Config,
		formatBytes,
		formatCost,
		formatCount,
		formatDuration,
		formatDurationLong,
		Time
	} from '#lib';
	import { untrack } from 'svelte';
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
		{ label: 'Review requested', ago: 3 * day },
		{ label: 'Release tagged', ago: 40 * day },
		{ label: 'Repository created', ago: 400 * day },
		{ label: 'Next backup', ago: -5 * minute }
	];

	const locales = ['en', 'es-CL', 'de', 'ja'];

	const clock = new Clock(untrack(() => data.now));

	const turns = [
		{ input: 38_400, output: 2_100, cost: 0.0031 },
		{ input: 1_250_000, output: 48_200, cost: 1.274 },
		{ input: 912, output: 64, cost: 0.000004 }
	];
	const sizes = [512, 2048, 1_234_567, 3_500_000_000];
	const durations = [420, 12_400, 64_000, 3_900_000];
</script>

<ComponentPage
	name="Format"
	imports={[
		'Time',
		'formatRelativeTime',
		'formatTime',
		'formatCount',
		'formatCost',
		'formatBytes',
		'formatDuration',
		'formatDurationLong'
	]}
>
	<Example title="Relative times">
		<Config now={data.now}>
			<dl class="rows">
				{#each events as event (event.label)}
					<dt>{event.label}</dt>
					<dd><Time value={data.now - event.ago} relative timeZone="UTC" /></dd>
				{/each}
			</dl>
		</Config>
	</Example>

	<Example title="Locales">
		<dl class="rows">
			{#each locales as locale (locale)}
				<dt>{locale}</dt>
				<dd>
					<Config {locale} now={data.now}>
						<Time value={data.now - 2 * minute} relative timeZone="UTC" />,
						<Time value={data.now - 3 * day} relative timeZone="UTC" />,
						<Time value={data.now - 3 * day} relative unitDisplay="long" timeZone="UTC" />
					</Config>
				</dd>
			{/each}
		</dl>
	</Example>

	<Example title="With a clock">
		<Config now={clock.now}>
			<p>Page opened <Time value={data.now} relative timeZone="UTC" /></p>
		</Config>
	</Example>

	<Example title="Absolute time">
		<p>
			<Time value={data.now} format={{ hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }} />
			UTC
		</p>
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

	<Example title="Durations">
		<dl class="rows numbers durations">
			{#each durations as duration (duration)}
				<dt>{formatCount(duration, 'en')} ms</dt>
				<dd>{formatDuration(duration, 'en')}</dd>
				<dd>{formatDurationLong(duration, 'en')}</dd>
			{/each}
		</dl>
	</Example>
</ComponentPage>

<style>
	.rows {
		display: grid;
		grid-template-columns: max-content auto;
		gap: var(--palta-space-2) var(--palta-space-6);
		margin: 0;
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-body);
	}

	.durations {
		grid-template-columns: max-content auto auto;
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
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-body);
	}

	@media (width < 48rem) {
		.rows {
			column-gap: var(--palta-space-4);
		}
	}
</style>
