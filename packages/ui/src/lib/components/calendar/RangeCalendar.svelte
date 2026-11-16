<!--
@component
Month grids to pick a range of days: a press with no start, or after a complete range, sets the
start; the next press sets the other end, and a day before the start becomes the start. Renders a
`<div>` holding one or two months, each a header and a `role="grid"` table.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import { CalendarState, dayOrUndefined, warnInvalidDays } from './calendar-state.svelte.js';
	import CalendarView from './CalendarView.svelte';
	import type { CalendarBaseProps, DayRange } from './types.js';

	interface Props extends CalendarBaseProps {
		/** Bindable. The picked range, or `undefined` while none is. */
		value?: DayRange;
		/** Called on each pick by the user. */
		onValueChange?: (value: DayRange) => void;
		/** Months side by side, which wrap to a column when they do not fit. Defaults to 1. */
		months?: 1 | 2;
	}

	let {
		value = $bindable(),
		onValueChange,
		months = 1,
		min,
		max,
		autofocus = false,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	/**
	 * The value with its days checked: a start that is not a day is no range, an end that is not a day is none, and an
	 * end before the start swaps with it.
	 */
	const range = $derived.by((): DayRange | undefined => {
		const start = dayOrUndefined(value?.start);
		if (start === undefined) return undefined;
		const end = dayOrUndefined(value?.end) ?? null;
		return end !== null && end < start ? { start: end, end: start } : { start, end };
	});

	const calendar = new CalendarState({
		get min() {
			return dayOrUndefined(min);
		},
		get max() {
			return dayOrUndefined(max);
		},
		get months() {
			return months;
		},
		get locale() {
			return config.locale;
		},
		get now() {
			return config.now;
		},
		get autofocus() {
			return autofocus;
		},
		range: true,
		get selection() {
			return range;
		},
		pick(day) {
			const next: DayRange =
				range === undefined || range.end !== null
					? { start: day, end: null }
					: day < range.start
						? { start: day, end: range.start }
						: { start: range.start, end: day };
			value = next;
			onValueChange?.(next);
		}
	});

	warnInvalidDays('RangeCalendar', () => ({
		'value.start': value?.start,
		'value.end': value?.end,
		min,
		max
	}));
</script>

<CalendarView bind:ref {...rest} {calendar} />
