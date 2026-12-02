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
	import DatePickerList from './DatePickerList.svelte';
	import DatePickerPresets from './DatePickerPresets.svelte';
	import DatePickerTrigger from './DatePickerTrigger.svelte';
	import { PickerPanel } from './picker.svelte.js';
	import { PresetList } from './preset-list.svelte.js';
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

	/**
	 * Below the compact breakpoint, a picker with presets opens on their list, whose last option
	 * turns the panel into the calendar.
	 */
	const opensOnList = $derived(compact.below && presets.length > 0);
	let listMode = $state(false);
	const listShown = $derived(compact.below && listMode);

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
		},
		get listShown() {
			return listShown;
		},
		opened() {
			// Not a $derived: read once on an open from closed, and kept on a reopen while closing.
			listMode = opensOnList;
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

	const pressedIndex = $derived(
		day !== undefined ? presets.length : presets.findIndex((preset) => preset.key === pressed)
	);
	const listId = $props.id();
	const list = new PresetList({
		active: () => open && listShown,
		selected: () => pressedIndex,
		choose: (index) => {
			if (index < presets.length) {
				pickPreset(presets[index].key);
				return;
			}
			listMode = false;
			panel.grow();
		},
		close: () => panel.close()
	});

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
		haspopup={(open ? listShown : opensOnList) ? 'listbox' : 'dialog'}
		activedescendant={open && listShown ? list.core.highlighted?.id : undefined}
		onlistkey={(event) => list.keydown(event)}
		class={className}
	/>
	<Popover.Content
		side="bottom"
		align="start"
		keepSide={false}
		role={listShown ? 'listbox' : 'dialog'}
		aria-label={listShown ? config.messages.presets : config.messages.chooseDate}
		class={['palta-date-picker-content', listShown && 'palta-listbox']}
		data-size={listShown ? (trigger.size ?? 'md') : undefined}
		data-list={listShown ? '' : undefined}
		data-layout={compact.below ? 'compact' : 'wide'}
		data-growing={panel.growing ? '' : undefined}
		data-floating-grow={panel.growing ? '' : undefined}
		data-floating-follow=""
	>
		<div class="palta-date-picker-body" data-slot="date-picker-body" {@attach panel.body}>
			{#if listShown}
				<DatePickerList
					{list}
					labels={[...presets.map((preset) => preset.label), config.messages.rangeCustom]}
					selected={pressedIndex}
					idBase="{listId}-option"
				/>
			{:else if presets.length > 0 && !compact.below}
				<div class="palta-date-picker-side" data-slot="date-picker-side">
					<DatePickerPresets {presets} {pressed} target={pressed} onpick={pickPreset} />
				</div>
			{/if}
			{#if !listShown}
				<div class="palta-date-picker-main" data-slot="date-picker-main">
					<Calendar
						value={day}
						{min}
						{max}
						autofocus={pressed === undefined || compact.below}
						onValueChange={pickDay}
						{onclick}
					/>
				</div>
			{/if}
		</div>
	</Popover.Content>
</Popover.Root>
