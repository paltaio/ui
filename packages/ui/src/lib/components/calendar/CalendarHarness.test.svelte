<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import type { CalendarDay, DayRange } from '../../index.js';
	import Calendar from './Calendar.svelte';
	import RangeCalendar from './RangeCalendar.svelte';

	let {
		kind = 'single',
		value = $bindable(),
		onValueChange,
		months,
		min,
		max,
		locale,
		dir,
		now = Date.parse('2026-11-10T12:00:00Z'),
		reducedMotion = false
	}: {
		kind?: 'single' | 'range';
		value?: CalendarDay;
		onValueChange?: (value: CalendarDay) => void;
		months?: 1 | 2;
		min?: CalendarDay;
		max?: CalendarDay;
		locale?: string;
		dir?: Direction;
		now?: number;
		reducedMotion?: boolean;
	} = $props();

	let range: DayRange | undefined = $state();

	const shown = $derived.by(() => {
		if (kind === 'single') return value ?? 'none';
		return range ? `${range.start} - ${range.end ?? 'open'}` : 'none';
	});
</script>

<input aria-label="Start" />

<Config {locale} {now}>
	<div {dir} data-rm={reducedMotion ? '' : undefined}>
		{#if kind === 'single'}
			<Calendar bind:value {onValueChange} {min} {max} aria-label="Day" />
		{:else}
			<RangeCalendar bind:value={range} {months} {min} aria-label="Range" />
		{/if}
	</div>
</Config>

<output data-testid="value">{shown}</output>
