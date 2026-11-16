import type { CalendarDay } from '../../dates/days.js';

/** A choice the app resolves itself, such as "30 days". The key may be the empty string. */
export interface DatePreset {
	key: string;
	label: string;
}

/** A preset by its key, or a day as `YYYY-MM-DD`. */
export type DatePickerValue = { preset: string } | { day: CalendarDay };

/**
 * A preset by its key, or a range of instants in epoch milliseconds. `end` is exclusive: the end of
 * the minute or hour the To field names. `end: null` is a range open to now; `start: null` is a
 * start that is missing.
 */
export type DateRangePickerValue =
	| { preset: string }
	| { start: number | null; end: number | null };

/** Whether a custom range takes times in minutes or in whole UTC hours. */
export type DateRangeStep = 'minute' | 'hour';
