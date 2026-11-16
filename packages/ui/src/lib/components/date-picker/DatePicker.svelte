<!--
@component
A button that opens a panel to pick one day from a calendar, or one of the app's presets. A
preset keeps its key: the app resolves it.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import type { CalendarDay } from '../../dates/days.js';
	import { mediumDate } from '../../dates/names.js';
	import { Breakpoint } from '../../viewport/breakpoint.svelte.js';
	import { warnInvalidDays } from '../calendar/calendar-state.svelte.js';
	import Calendar from '../calendar/Calendar.svelte';
	import * as Popover from '../popover/index.js';
	import DatePickerPresets from './DatePickerPresets.svelte';
	import DatePickerTrigger from './DatePickerTrigger.svelte';
	import { PickerPanel } from './picker.svelte.js';
	import { knownPreset, presetLabel, readDate, type PickerProps } from './shared.js';
	import type { DatePickerValue, DatePreset } from './types.js';
	import './date-picker.css';

	interface Props extends PickerProps {
		/** Bindable. A preset by its key or a day, or `undefined` for the placeholder. */
		value?: DatePickerValue;
		/** Called when the user picks another preset or day. */
		onValueChange?: (value: DatePickerValue) => void;
		/** The presets shown with the calendar, in order. */
		presets?: readonly DatePreset[];
	}

	let {
		value = $bindable(),
		onValueChange,
		presets = [],
		min,
		max,
		placeholder,
		open = $bindable(false),
		onOpenChange,
		class: className,
		ref = $bindable(null),
		...trigger
	}: Props = $props();

	const config = getConfig();
	const compact = new Breakpoint('compact');
	const current = $derived(readDate(value));
	const pressed = $derived(knownPreset(presets, current));
	const day = $derived(current && 'day' in current ? current.day : undefined);
	const text = $derived(
		pressed !== undefined
			? presetLabel(presets, pressed)
			: day !== undefined
				? mediumDate(config.locale, day)
				: undefined
	);

	warnInvalidDays('DatePicker', () => ({
		'value.day': value && 'day' in value ? value.day : undefined
	}));

	const panel = new PickerPanel({
		get open() {
			return open;
		},
		setOpen(next) {
			open = next;
			onOpenChange?.(next);
		},
		get disabled() {
			return trigger.disabled ?? false;
		},
		get trigger() {
			return ref;
		}
	});

	function pickPreset(key: string) {
		if (key !== pressed) {
			const next = { preset: key };
			value = next;
			onValueChange?.(next);
		}
		panel.finish();
	}

	function pickDay(day: CalendarDay) {
		const next = { day };
		value = next;
		onValueChange?.(next);
		panel.finish();
	}

	/** A press on the picked day, which the calendar does not report, closes the panel. */
	function onclick(event: MouseEvent) {
		const target = event.target;
		const button =
			target instanceof Element
				? target.closest<HTMLElement>('[data-slot="calendar-day"]:enabled')
				: null;
		if (button && button.dataset.day === day) panel.finish();
	}
</script>

<Popover.Root bind:open {onOpenChange}>
	<DatePickerTrigger
		bind:ref
		{...trigger}
		{text}
		placeholder={placeholder ?? config.messages.pickDate}
		picker="DatePicker"
		onopen={panel.show}
		class={className}
	/>
	<Popover.Content
		side="bottom"
		align="start"
		aria-label={config.messages.chooseDate}
		class="palta-date-picker-content"
		data-layout={compact.below ? 'compact' : 'wide'}
	>
		<div class="palta-date-picker-body" data-slot="date-picker-body">
			{#if presets.length > 0}
				<div class="palta-date-picker-side" data-slot="date-picker-side">
					<DatePickerPresets {presets} {pressed} target={pressed} onpick={pickPreset} />
				</div>
			{/if}
			<div class="palta-date-picker-main" data-slot="date-picker-main">
				<Calendar
					value={day}
					{min}
					{max}
					autofocus={pressed === undefined}
					onValueChange={pickDay}
					{onclick}
				/>
			</div>
		</div>
	</Popover.Content>
</Popover.Root>
