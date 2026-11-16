<script lang="ts">
	import { Calendar, Config, RangeCalendar, type CalendarDay, type DayRange } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const now = Date.parse('2026-11-10T08:00:00Z');

	let single: CalendarDay | undefined = $state();
	let start: CalendarDay | undefined = $state('2026-11-12');
	let range: DayRange | undefined = $state();
	let rtl: CalendarDay | undefined = $state('2026-11-10');

	const rangeText = (value: DayRange | undefined) =>
		value ? (value.end === null ? value.start : `${value.start} - ${value.end}`) : 'none';
</script>

<ComponentPage name="Calendar" imports={['Calendar', 'RangeCalendar']}>
	<Config {now}>
		<Example title="Single day">
			<div class="column">
				<Calendar bind:value={single} aria-label="Day" />
				<output>{single ?? 'none'}</output>
			</div>
		</Example>

		<Example title="With limits">
			<div class="column">
				<Calendar bind:value={start} min="2026-11-05" max="2026-11-24" aria-label="Start day" />
				<output>{start ?? 'none'}</output>
			</div>
		</Example>

		<Example title="Range">
			<div class="column">
				<RangeCalendar bind:value={range} months={2} aria-label="Range" />
				<output>{rangeText(range)}</output>
			</div>
		</Example>

		<Example title="Right to left">
			<div class="column" dir="rtl" lang="ar-EG">
				<Config dir="rtl" locale="ar-EG">
					<Calendar bind:value={rtl} aria-label="Right to left calendar" />
				</Config>
				<output>{rtl ?? 'none'}</output>
			</div>
		</Example>
	</Config>
</ComponentPage>

<style>
	.column {
		display: grid;
		justify-items: start;
		gap: var(--palta-space-4);
		min-inline-size: 0;
		max-inline-size: 100%;
	}

	output {
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-variant-numeric: tabular-nums;
	}
</style>
