import { expect, test } from 'vitest';
import { formatRelativeTime } from './relative.js';

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;

/** 01:00 UTC, so a span of more than a day crosses two midnights. */
const now = Date.UTC(2026, 9, 23, 1);

/** What a relative time should read, built with `Intl` so it follows the engine's locale data. */
const relative = (
	value: number,
	unit: Intl.RelativeTimeFormatUnit,
	locale = 'en',
	style: Intl.RelativeTimeFormatStyle = 'narrow'
) => new Intl.RelativeTimeFormat(locale, { style, numeric: 'auto' }).format(value, unit);

const date = (value: number, timeZone: string, year: boolean) =>
	new Intl.DateTimeFormat('en', {
		month: 'short',
		day: 'numeric',
		year: year ? 'numeric' : undefined,
		timeZone
	}).format(value);

const ago = (ms: number, options?: Parameters<typeof formatRelativeTime>[3]) =>
	formatRelativeTime(now - ms, now, 'en', { timeZone: 'UTC', ...options });

test('switches units at each cutoff', () => {
	const cases: [ms: number, text: string][] = [
		[44.9 * second, relative(0, 'second')],
		[45 * second, relative(-1, 'minute')],
		[44 * minute, relative(-44, 'minute')],
		[45 * minute, relative(-1, 'hour')],
		[47 * hour + 59 * minute, relative(-48, 'hour')],
		[48 * hour, date(now - 48 * hour, 'UTC', false)]
	];

	for (const [ms, text] of cases) {
		expect(ago(ms), `${ms} ms ago`).toBe(text);
	}

	// Days show only with a threshold past 48 hours.
	const week = { threshold: 7 * day };
	expect(ago(48 * hour, week)).toBe(relative(-2, 'day'));
	expect(ago(22 * hour, week)).toBe(relative(-22, 'hour'));
});

test('rounds to the nearest whole unit and counts days as 24-hour spans', () => {
	expect(ago(100 * second)).toBe(relative(-2, 'minute'));
	expect(ago(54 * hour, { threshold: 7 * day })).toBe(relative(-2, 'day'));
});

test('a future value reads in the future tense', () => {
	expect(formatRelativeTime(now + 5 * minute, now, 'en')).toBe(relative(5, 'minute'));
});

test('takes a Date as well as epoch milliseconds', () => {
	expect(formatRelativeTime(new Date(now - 3 * hour), new Date(now), 'en')).toBe(
		relative(-3, 'hour')
	);
});

test('the date carries the year only when it differs from the year of now in the same time zone', () => {
	const utc = { timeZone: 'UTC' };
	const sameYear = Date.UTC(2026, 0, 11, 12);
	const lastYear = Date.UTC(2025, 9, 11, 12);
	expect(formatRelativeTime(sameYear, now, 'en', utc)).toBe(date(sameYear, 'UTC', false));
	expect(formatRelativeTime(lastYear, now, 'en', utc)).toBe(date(lastYear, 'UTC', true));

	// 02:00 UTC on New Year's Day is still the last day of the old year in Santiago.
	const newYear = Date.UTC(2026, 0, 1, 2);
	const december = Date.UTC(2025, 11, 20, 12);
	const timeZone = 'America/Santiago';
	expect(formatRelativeTime(december, newYear, 'en', { timeZone })).toBe(
		date(december, timeZone, false)
	);
});

test('takes the style, the threshold and the locale it is given', () => {
	expect(ago(2 * minute, { style: 'long' })).toBe(relative(-2, 'minute', 'en', 'long'));
	expect(ago(day, { threshold: day })).toBe(date(now - day, 'UTC', false));
	expect(formatRelativeTime(now - 2 * minute, now, 'de')).toBe(relative(-2, 'minute', 'de'));
});

test('past 48 hours the days are a count in every locale, never a calendar word', () => {
	const days = (value: number, numeric: 'auto' | 'always') =>
		new Intl.RelativeTimeFormat('es-CL', { style: 'narrow', numeric }).format(value, 'day');
	expect(days(-2, 'auto')).not.toBe(days(-2, 'always'));

	const week = { threshold: 7 * day, timeZone: 'UTC' };
	expect(formatRelativeTime(now - 50 * hour, now, 'es-CL', week)).toBe(days(-2, 'always'));
});

test('a value outside the Date range formats as an empty string', () => {
	expect(formatRelativeTime(1e16, now, 'en')).toBe('');
});
