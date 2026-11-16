<script lang="ts">
	import {
		addDays,
		Button,
		Config,
		DatePicker,
		DateRangePicker,
		Dialog,
		endOfDay,
		Field,
		today,
		type DatePickerValue,
		type DatePreset,
		type DateRangePickerValue
	} from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const now = Date.parse('2026-11-10T08:00:00Z');
	const day = today(now);

	const expiryPresets: DatePreset[] = [
		{ key: '30', label: '30 days' },
		{ key: '90', label: '90 days' },
		{ key: '365', label: '365 days' },
		{ key: 'never', label: 'Never' }
	];
	const pausePresets: DatePreset[] = [
		{ key: '1', label: '1 day' },
		{ key: '7', label: '7 days' },
		{ key: '30', label: '30 days' }
	];
	const recentPresets: DatePreset[] = [
		{ key: '', label: 'Any time' },
		{ key: '1h', label: 'Last hour' },
		{ key: '24h', label: 'Last 24 hours' },
		{ key: '7d', label: 'Last 7 days' },
		{ key: '30d', label: 'Last 30 days' }
	];
	const reportPresets: DatePreset[] = [
		{ key: '', label: 'This month' },
		{ key: '24h', label: 'Last 24 hours' },
		{ key: '7d', label: 'Last 7 days' },
		{ key: '30d', label: 'Last 30 days' }
	];

	let expiry: DatePickerValue | undefined = $state({ preset: '30' });
	let resume: DatePickerValue | undefined = $state({ preset: '7' });
	let review: DatePickerValue | undefined = $state();
	let archive: DatePickerValue | undefined = $state({ day: '2026-12-01' });
	let minutes: DateRangePickerValue | undefined = $state({ preset: '' });
	let hours: DateRangePickerValue | undefined = $state({ preset: '' });
	let openRange: DateRangePickerValue | undefined = $state({
		start: Date.parse('2026-11-03T14:00:00Z'),
		end: null
	});
	let missing: DateRangePickerValue | undefined = $state({ start: null, end: null });

	function shown(value: DatePickerValue | undefined) {
		if (!value) return 'none';
		if ('preset' in value) return `preset ${value.preset}`;
		return new Date(endOfDay(value.day)).toISOString();
	}

	const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());

	function shownRange(value: DateRangePickerValue | undefined) {
		if (!value) return 'none';
		if ('preset' in value) return JSON.stringify(value);
		return JSON.stringify({ start: iso(value.start), end: iso(value.end) });
	}
</script>

<ComponentPage name="DatePicker" imports={['DatePicker', 'DateRangePicker']} doc="date-picker">
	<Config {now}>
		<Example title="Expiry">
			<div class="column">
				<Field label="Expires" description="A picked day expires at the end of that day.">
					{#snippet child({ props })}
						<DatePicker
							{...props}
							bind:value={expiry}
							presets={expiryPresets}
							min={addDays(day, 1)}
							max={addDays(day, 3650)}
						/>
					{/snippet}
				</Field>
				<output>{shown(expiry)}</output>
			</div>
		</Example>

		<Example title="In a dialog">
			<Dialog.Root>
				<Dialog.Trigger>
					{#snippet child({ props })}
						<Button {...props}>Pause alerts</Button>
					{/snippet}
				</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Title>Pause alerts</Dialog.Title>
					<div class="column">
						<Field label="Resume on">
							{#snippet child({ props })}
								<DatePicker
									{...props}
									bind:value={resume}
									presets={pausePresets}
									min={day}
									max={addDays(day, 30)}
								/>
							{/snippet}
						</Field>
						<output>{shown(resume)}</output>
					</div>
				</Dialog.Content>
			</Dialog.Root>
		</Example>

		<Example title="Invalid">
			<div class="column">
				<Field label="Review date" error="Pick a review date">
					{#snippet child({ props })}
						<DatePicker {...props} bind:value={review} />
					{/snippet}
				</Field>
				<output>{shown(review)}</output>
			</div>
		</Example>

		<Example title="Disabled">
			<div class="column">
				<Field label="Archive date">
					{#snippet child({ props })}
						<DatePicker {...props} bind:value={archive} disabled />
					{/snippet}
				</Field>
				<output>{shown(archive)}</output>
			</div>
		</Example>

		<Example title="Range in minutes">
			<div class="column wide">
				<div class="filters">
					<DateRangePicker
						bind:value={minutes}
						presets={recentPresets}
						step="minute"
						max={day}
						aria-label="Time range"
					/>
				</div>
				<output>{shownRange(minutes)}</output>
			</div>
		</Example>

		<Example title="Range in UTC hours">
			<div class="column wide">
				<div class="filters">
					<DateRangePicker
						bind:value={hours}
						presets={reportPresets}
						step="hour"
						max={day}
						aria-label="Period"
					/>
				</div>
				<output>{shownRange(hours)}</output>
			</div>
		</Example>

		<Example title="Open range">
			<div class="column wide">
				<div class="filters">
					<DateRangePicker
						bind:value={openRange}
						presets={recentPresets}
						max={day}
						aria-label="Open range"
					/>
				</div>
				<output>{shownRange(openRange)}</output>
			</div>
		</Example>

		<Example title="Missing start">
			<div class="column wide">
				<div class="filters">
					<DateRangePicker
						bind:value={missing}
						presets={recentPresets}
						max={day}
						aria-label="Range from the URL"
					/>
				</div>
				<output>{shownRange(missing)}</output>
			</div>
		</Example>
	</Config>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 20rem);
	}

	.wide {
		inline-size: 100%;
	}

	/* A filter bar: the picker is 16rem wide from the compact breakpoint, and full width below it. */
	.filters {
		display: flex;
	}

	@media (width >= 600px) {
		.filters > :global(.palta-date-picker-trigger) {
			inline-size: 16rem;
		}
	}

	output {
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}
</style>
