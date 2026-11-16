/**
 * A day of the proleptic Gregorian calendar as `YYYY-MM-DD`, years 0001 to 9999. It holds no time
 * and no zone, and two days compare as strings.
 */
export type CalendarDay = string;

/** A month as `YYYY-MM`. */
export type CalendarMonth = string;

const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
export const msPerDay = 86_400_000;

export const firstDay: CalendarDay = '0001-01-01';
export const lastDay: CalendarDay = '9999-12-31';

const pad = (value: number, length: number) => String(value).padStart(length, '0');

/**
 * Milliseconds of UTC midnight of a year, month (1 to 12) and day. The years 0 to 99 keep their
 * value.
 */
export function utcMidnight(year: number, month: number, day: number): number {
	const date = new Date(0);
	date.setUTCFullYear(year, month - 1, day);
	return date.getTime();
}

function parts(day: CalendarDay): [number, number, number] {
	return [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))];
}

/** Milliseconds of UTC midnight of the day. */
export const dayToUtc = (day: CalendarDay) => utcMidnight(...parts(day));

/** The day of the UTC date of `ms`. */
export function utcToDay(ms: number): CalendarDay {
	const date = new Date(ms);
	return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** Whether `value` is a real day as `YYYY-MM-DD`, in the years 0001 to 9999. */
export function isDay(value: unknown): value is CalendarDay {
	if (typeof value !== 'string') return false;
	const match = dayPattern.exec(value);
	if (!match || Number(match[1]) < 1) return false;
	return utcToDay(dayToUtc(value)) === value;
}

const firstMs = utcMidnight(1, 1, 1);
const lastMs = utcMidnight(9999, 12, 31);

/**
 * The day `days` after `day`, or before it when negative, within 0001-01-01 and 9999-12-31. `days`
 * is a whole number.
 */
export const addDays = (day: CalendarDay, days: number): CalendarDay =>
	utcToDay(Math.min(Math.max(dayToUtc(day) + days * msPerDay, firstMs), lastMs));

function daysInMonth(year: number, month: number): number {
	const date = new Date(0);
	date.setUTCFullYear(year, month, 0);
	return date.getUTCDate();
}

/**
 * The same day number `months` on, or the last day of that month when it is shorter, within
 * 0001-01-01 and 9999-12-31.
 */
export function addMonths(day: CalendarDay, months: number): CalendarDay {
	const [year, month, date] = parts(day);
	const index = year * 12 + month - 1 + months;
	if (index < 12) return firstDay;
	if (index >= 10_000 * 12) return lastDay;
	const nextYear = Math.floor(index / 12);
	const nextMonth = index - nextYear * 12 + 1;
	const nextDate = Math.min(date, daysInMonth(nextYear, nextMonth));
	return `${pad(nextYear, 4)}-${pad(nextMonth, 2)}-${pad(nextDate, 2)}`;
}

/** 0 is Sunday. */
export const dayOfWeek = (day: CalendarDay) => new Date(dayToUtc(day)).getUTCDay();

export const monthOf = (day: CalendarDay): CalendarMonth => day.slice(0, 7);

export const shiftMonth = (month: CalendarMonth, months: number): CalendarMonth =>
	monthOf(addMonths(`${month}-01`, months));

/** Months from `from` to `to`, negative when `to` comes first. */
export function monthsBetween(from: CalendarMonth, to: CalendarMonth): number {
	const index = (month: CalendarMonth) =>
		Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
	return index(to) - index(from);
}

/**
 * The 42 days, six weeks, from the last `weekStart` on or before the first of `month`, with `null`
 * in place of a day before 0001-01-01 or after 9999-12-31.
 */
export function monthGrid(month: CalendarMonth, weekStart: number): (CalendarDay | null)[] {
	const firstOfMonth = `${month}-01`;
	const start = dayToUtc(firstOfMonth) - ((dayOfWeek(firstOfMonth) - weekStart + 7) % 7) * msPerDay;
	return Array.from({ length: 42 }, (_, index) => {
		const ms = start + index * msPerDay;
		return ms < firstMs || ms > lastMs ? null : utcToDay(ms);
	});
}

export const clampDay = (day: CalendarDay, min: CalendarDay, max: CalendarDay) =>
	day < min ? min : day > max ? max : day;
