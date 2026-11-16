<!--
@component
A month grid to pick one day. Renders a `<div>` holding the month's header and `role="grid"` table.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import { CalendarState, dayOrUndefined, warnInvalidDays } from './calendar-state.svelte.js';
	import CalendarView from './CalendarView.svelte';
	import type { CalendarBaseProps, CalendarDay } from './types.js';

	interface Props extends CalendarBaseProps {
		/** Bindable. The picked day as `YYYY-MM-DD`, or `undefined` while none is. */
		value?: CalendarDay;
		/** Called when the user picks another day. */
		onValueChange?: (value: CalendarDay) => void;
	}

	let {
		value = $bindable(),
		onValueChange,
		min,
		max,
		autofocus = false,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const day = $derived(dayOrUndefined(value));

	const calendar = new CalendarState({
		get min() {
			return dayOrUndefined(min);
		},
		get max() {
			return dayOrUndefined(max);
		},
		months: 1,
		get locale() {
			return config.locale;
		},
		get now() {
			return config.now;
		},
		get autofocus() {
			return autofocus;
		},
		range: false,
		get selection() {
			return day === undefined ? undefined : { start: day, end: null };
		},
		pick(next) {
			if (next === day) return;
			value = next;
			onValueChange?.(next);
		}
	});

	warnInvalidDays('Calendar', () => ({ value, min, max }));
</script>

<CalendarView bind:ref {...rest} {calendar} />
