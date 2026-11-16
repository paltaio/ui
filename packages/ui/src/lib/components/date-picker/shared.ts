import type { ClassValue } from 'svelte/elements';
import type { Messages } from '../../config/messages.js';
import { dateFormat } from '../../format/intl.js';
import { isDay, type CalendarDay } from '../../dates/days.js';
import { browserZone, dayOf, isDayInstant, minuteStart } from '../../dates/zones.js';
import type { DatePickerValue, DatePreset, DateRangePickerValue, DateRangeStep } from './types.js';

/** The trigger props both pickers take, the ones a `Field` spreads among them. */
export interface DatePickerTriggerProps {
	/** Defaults to `md`. The heights of the `Button` sizes. */
	size?: 'sm' | 'md';
	/** Disables the trigger, which then never opens the panel. */
	disabled?: boolean;
	/** Sets `aria-required="true"` on the trigger. A `Field` with `required` sets it. */
	required?: boolean;
	/** The trigger's id. A `Field` sets it. */
	id?: string;
	'aria-labelledby'?: string;
	'aria-describedby'?: string;
	'aria-invalid'?: 'true' | 'false' | boolean;
	/** Names the trigger without a `Field`. */
	'aria-label'?: string;
}

/** The props both pickers take besides `value`, `onValueChange` and `presets`. */
export interface PickerProps extends DatePickerTriggerProps {
	/** The first day that can be picked. */
	min?: CalendarDay;
	/** The last day that can be picked. */
	max?: CalendarDay;
	/** Shown while the trigger shows no value. Defaults to the `pickDate` or `pickRange` message. */
	placeholder?: string;
	/** Bindable. */
	open?: boolean;
	/** Called each time the panel opens or closes, except when `open` is set from outside. */
	onOpenChange?: (open: boolean) => void;
	/** Goes to the trigger. */
	class?: ClassValue;
	/** Bindable. The trigger. */
	ref?: HTMLElement | null;
}

export const stepMs: Record<DateRangeStep, number> = { minute: 60_000, hour: 3_600_000 };

/** The start of the wall-clock minute in the zone, or of the UTC hour, that holds `t`. */
export const floorStep = (t: number, step: DateRangeStep, zone: string) =>
	step === 'minute' ? minuteStart(t, zone) : Math.floor(t / stepMs.hour) * stepMs.hour;

/** A finite number in the range of `Date`. */
const isInstant = (t: unknown): t is number => typeof t === 'number' && Math.abs(t) <= 8.64e15;

/**
 * An instant whose day in the browser's zone, or for an end the day of the millisecond before it,
 * is in the years 0001 to 9999.
 */
function inDays(t: unknown, end: boolean): t is number {
	return isInstant(t) && isDayInstant(end ? t - 1 : t, browserZone());
}

/** The value with a day that is not a real day read as no value. */
export function readDate(value: DatePickerValue | undefined): DatePickerValue | undefined {
	if (!value) return undefined;
	if ('preset' in value) return value;
	return isDay(value.day) ? value : undefined;
}

/**
 * The value with `null` for a start that is not a finite number or whose day in the browser's zone
 * is outside the years 0001 to 9999, and for an end whose millisecond before fails that check; a
 * range that ends at or before its start, both read as instants, reads as one with neither.
 */
export function readRange(
	value: DateRangePickerValue | undefined
): DateRangePickerValue | undefined {
	if (!value) return undefined;
	if ('preset' in value) return value;
	const start = inDays(value.start, false) ? value.start : null;
	const end = inDays(value.end, true) ? value.end : null;
	if (start !== null && end !== null && end <= start) return { start: null, end: null };
	return { start, end };
}

/**
 * What in a value from outside is read as missing, one development warning each: a start, an end,
 * and an end at or before a start that both read as instants.
 */
export function rangeProblems(value: DateRangePickerValue | undefined): string[] {
	if (!value || 'preset' in value) return [];
	const { start, end } = value;
	const problems: string[] = [];
	const startRead = start === null || inDays(start, false);
	const endRead = end === null || inDays(end, true);
	if (!startRead) {
		problems.push('value.start is not an instant in the years 0001 to 9999 and reads as null');
	}
	if (!endRead) {
		problems.push(
			'value.end is not an instant that ends in the years 0001 to 9999 and reads as null'
		);
	}
	if (startRead && endRead && start !== null && end !== null && end <= start) {
		problems.push('value.end is not after value.start');
	}
	return problems;
}

export const presetLabel = (presets: readonly DatePreset[], key: string) =>
	presets.find((preset) => preset.key === key)?.label;

/** The key of the value's preset when one of `presets` has it. */
export const knownPreset = (
	presets: readonly DatePreset[],
	value: DatePickerValue | DateRangePickerValue | undefined
) =>
	value && 'preset' in value && presetLabel(presets, value.preset) !== undefined
		? value.preset
		: undefined;

/**
 * The text of a range on the trigger, in the browser's zone: both ends as one range, or the start
 * with `rangeFromNow`, or the end with `rangeUntil`. The end shown is the step that holds
 * `end - 1`; with a start at or after that step, the range shows as the start alone. `undefined`
 * with neither.
 */
export function rangeText(
	range: { start: number | null; end: number | null },
	step: DateRangeStep,
	locale: string,
	today: CalendarDay,
	messages: Messages
): string | undefined {
	const { start } = range;
	const zone = browserZone();
	const end = range.end === null ? null : floorStep(range.end - 1, step, zone);
	const year = today.slice(0, 4);
	const otherYear = [start, end].some((t) => t !== null && dayOf(t, zone).slice(0, 4) !== year);
	const format = dateFormat(locale, {
		calendar: 'gregory',
		timeZone: zone,
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		...(otherYear ? { year: 'numeric' } : {})
	});
	if (end === null) {
		return start === null
			? undefined
			: messages.rangeFromNow.replace('{start}', format.format(start));
	}
	if (start === null) return messages.rangeUntil.replace('{end}', format.format(end));
	return format.formatRange(start, Math.max(start, end));
}
