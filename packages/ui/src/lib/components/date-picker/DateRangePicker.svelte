<!--
@component
A button that opens a panel to pick one of the app's presets or a range of days with a start and
end time, applied with Apply. The range shows while Custom is pressed, and always when there are
no presets. A preset keeps its key: the app resolves it.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import { browserZone, instantOrClock, today } from '../../dates/zones.js';
	import { Breakpoint } from '../../viewport/breakpoint.svelte.js';
	import Button from '../button/Button.svelte';
	import RangeCalendar from '../calendar/RangeCalendar.svelte';
	import * as Popover from '../popover/index.js';
	import DatePickerPresets from './DatePickerPresets.svelte';
	import DatePickerTrigger from './DatePickerTrigger.svelte';
	import DateRangeTime from './DateRangeTime.svelte';
	import { fitPanel, PickerPanel } from './picker.svelte.js';
	import { RangeDraft } from './range-draft.svelte.js';
	import {
		knownPreset,
		presetLabel,
		rangeProblems,
		rangeText,
		readRange,
		type PickerProps
	} from './shared.js';
	import type { DatePreset, DateRangePickerValue, DateRangeStep } from './types.js';
	import './date-picker.css';

	interface Props extends PickerProps {
		/** Bindable. A preset by its key or a range of instants, or `undefined` for the placeholder. */
		value?: DateRangePickerValue;
		/** Called when the user picks another preset or applies a range. */
		onValueChange?: (value: DateRangePickerValue) => void;
		/** The presets, in order. Custom comes after them. */
		presets?: readonly DatePreset[];
		/** Whether the times are in minutes or in whole UTC hours. Defaults to `minute`. */
		step?: DateRangeStep;
	}

	let {
		value = $bindable(),
		onValueChange,
		presets = [],
		step = 'minute',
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
	const current = $derived(readRange(value));
	const known = $derived(knownPreset(presets, current));
	const range = $derived(current && 'start' in current ? current : undefined);
	const text = $derived(
		known !== undefined
			? presetLabel(presets, known)
			: range
				? rangeText(range, step, config.locale, today(config.now), config.messages)
				: undefined
	);

	if (DEV) {
		$effect(() => {
			for (const problem of rangeProblems(value)) console.warn(`DateRangePicker: ${problem}`);
		});
	}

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

	function newDraft() {
		const zone = browserZone();
		const draft = new RangeDraft(step, zone, () => instantOrClock(config.now, zone));
		draft.build(range);
		return draft;
	}

	interface Opening {
		/**
		 * Whether the panel opens with Custom pressed: true for a range value. Without presets the
		 * custom section shows either way.
		 */
		readonly custom: boolean;
		/**
		 * What the panel marks with `autofocus`: a preset, by its key, or the calendar. `null` marks
		 * nothing, and Popover focuses the first tabbable element, the first preset.
		 */
		readonly target: { readonly preset: string } | 'calendar' | null;
		readonly draft: RangeDraft;
	}

	function opening(): Opening {
		return {
			custom: range !== undefined,
			target:
				known !== undefined
					? { preset: known }
					: range !== undefined || presets.length === 0
						? 'calendar'
						: null,
			draft: newDraft()
		};
	}

	/**
	 * While Custom grows the panel to the range, its size transitions and a move over the trigger
	 * glides. At other times it takes its body's size in the same frame, and so does a move over the
	 * trigger (a change of side still glides), so a row that opens or closes inside it never runs
	 * past its edge.
	 */
	let growing = $state(false);

	/**
	 * What the panel starts from, read from the value each time it opens from closed, so nothing from
	 * an earlier open is kept. A closing panel still renders what it showed, and an open before its
	 * close ends reverses the close and keeps it.
	 */
	let session = $state.raw(untrack(opening));
	/** Whether the body is in the DOM: from an open until the close has ended. */
	let rendered = false;
	$effect.pre(() => {
		if (open && !rendered) {
			session = untrack(opening);
			// A close during a growth unmounts the body before its marker ends.
			growing = false;
		}
	});

	function mounted() {
		rendered = true;
		return () => {
			rendered = false;
		};
	}
	let custom = $derived(session.custom);
	const customShown = $derived(custom || presets.length === 0);
	const target = $derived(session.target);
	let draft = $derived(session.draft);

	function commit(next: DateRangePickerValue) {
		value = next;
		onValueChange?.(next);
		panel.finish();
	}

	function pickPreset(key: string) {
		if (key === known) panel.finish();
		else commit({ preset: key });
	}

	function showCustom() {
		if (customShown) return;
		custom = true;
		growing = true;
		draft = newDraft();
	}

	function grown(event: AnimationEvent) {
		if (event.target === event.currentTarget && event.animationName === 'palta-date-picker-grow') {
			growing = false;
		}
	}

	function apply() {
		commit({ start: draft.from.value, end: draft.end });
	}
</script>

<Popover.Root bind:open {onOpenChange}>
	<DatePickerTrigger
		bind:ref
		{...trigger}
		{text}
		placeholder={placeholder ?? config.messages.pickRange}
		picker="DateRangePicker"
		onopen={panel.show}
		class={className}
	/>
	<Popover.Content
		side="bottom"
		align="start"
		aria-label={config.messages.chooseRange}
		class="palta-date-picker-content"
		data-layout={compact.below ? 'compact' : 'wide'}
		data-growing={growing ? '' : undefined}
		data-floating-follow={growing ? undefined : ''}
	>
		<div
			class="palta-date-picker-body"
			data-slot="date-picker-body"
			{@attach mounted}
			{@attach fitPanel}
			onanimationend={grown}
		>
			<div class="palta-date-picker-side" data-slot="date-picker-side">
				{#if presets.length > 0}
					<DatePickerPresets
						{presets}
						pressed={customShown ? undefined : known}
						target={target !== null && target !== 'calendar' ? target.preset : undefined}
						onpick={pickPreset}
						custom={{ pressed: customShown, onclick: showCustom }}
					/>
				{/if}
				<p class="palta-date-picker-zone" data-slot="date-range-picker-zone">
					{config.messages.timesIn.replace('{zone}', draft.zone)}
				</p>
			</div>
			{#if customShown}
				<div class="palta-date-picker-main" data-slot="date-picker-main">
					<RangeCalendar
						value={draft.days}
						onValueChange={(days) => draft.setDays(days)}
						months={compact.below ? 1 : 2}
						{min}
						{max}
						autofocus={target === 'calendar'}
					/>
					<div class="palta-date-picker-times" data-slot="date-range-picker-times">
						<DateRangeTime
							field={draft.from}
							label={config.messages.rangeFrom}
							step={draft.step}
							zone={draft.zone}
							rangeError={draft.startsAfterNow ? config.messages.rangeStartAfterNow : undefined}
						/>
						<DateRangeTime
							field={draft.to}
							label={config.messages.rangeTo}
							step={draft.step}
							zone={draft.zone}
							rangeError={draft.endsBeforeStart ? config.messages.rangeEndBeforeStart : undefined}
						/>
					</div>
					<Button
						variant="primary"
						size="sm"
						class="palta-date-picker-apply"
						disabled={!draft.canApply}
						onclick={apply}
					>
						{config.messages.apply}
					</Button>
				</div>
			{/if}
		</div>
	</Popover.Content>
</Popover.Root>
