import { addDays, type CalendarDay } from '../dates/days.js';
import { dayOf } from '../dates/zones.js';
import { dateFormat, epoch, relativeFormat } from './intl.js';

export interface DayOptions {
	/** The time zone the days are counted in. Defaults to the runtime's. */
	timeZone?: string;
}

/** The calendar day of epoch milliseconds in a zone, by default the runtime's. */
export const calendarDay = (ms: number, timeZone?: string): CalendarDay =>
	dayOf(ms, timeZone ?? dateFormat('en').resolvedOptions().timeZone);

/**
 * The calendar day of `value` against the day of `now`, both a `Date` or epoch milliseconds and
 * counted in `timeZone`: "Today", "Yesterday" or "Tomorrow", and any other day its weekday and
 * date, "Tuesday, Nov 17", with the year when it is not the year of `now`. The first letter is a
 * capital in the locale. An invalid `value` or `now` gives `''`.
 */
export function formatDay(
	value: Date | number,
	now: Date | number,
	locale: string,
	{ timeZone }: DayOptions = {}
): string {
	const at = epoch(value);
	const from = epoch(now);
	if (!Number.isFinite(at) || !Number.isFinite(from)) return '';
	const day = calendarDay(at, timeZone);
	const today = calendarDay(from, timeZone);
	// Only these three: `numeric: 'auto'` has words for other days in some locales, "anteayer".
	const near = [-1, 0, 1].find((offset) => addDays(today, offset) === day);
	const text =
		near === undefined
			? dateFormat(locale, {
					weekday: 'long',
					month: 'short',
					day: 'numeric',
					year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
					timeZone
				}).format(at)
			: relativeFormat(locale, 'long').format(near, 'day');
	return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
