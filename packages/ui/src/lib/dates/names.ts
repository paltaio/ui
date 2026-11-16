import { dateFormat } from '../format/intl.js';
import { addDays, dayToUtc, type CalendarDay, type CalendarMonth } from './days.js';

const gregorianUtc = { calendar: 'gregory', timeZone: 'UTC' } as const;

const format = (locale: string, day: CalendarDay, options: Intl.DateTimeFormatOptions) =>
	dateFormat(locale, { ...gregorianUtc, ...options }).format(dayToUtc(day));

/** The narrow weekday names, from `weekStart` (0 is Sunday) on. */
export const weekdayNames = (locale: string, weekStart: number) =>
	// 2026-01-04 is a Sunday.
	Array.from({ length: 7 }, (_, index) =>
		format(locale, addDays('2026-01-04', weekStart + index), { weekday: 'narrow' })
	);

/** The month and year, such as "November 2026". */
export const monthTitle = (locale: string, month: CalendarMonth) =>
	format(locale, `${month}-01`, { month: 'long', year: 'numeric' });

/** The day number in the locale's digits. */
export const dayNumber = (locale: string, day: CalendarDay) =>
	dateFormat(locale, { ...gregorianUtc, day: 'numeric' })
		.formatToParts(dayToUtc(day))
		.filter((part) => part.type === 'day')
		.map((part) => part.value)
		.join('');

/** The full date, such as "Wednesday, November 18, 2026". */
export const dayName = (locale: string, day: CalendarDay) =>
	format(locale, day, { dateStyle: 'full' });

/** The medium date, such as "Dec 10, 2026". */
export const mediumDate = (locale: string, day: CalendarDay) =>
	format(locale, day, { dateStyle: 'medium' });
