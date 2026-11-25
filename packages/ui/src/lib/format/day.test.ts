import { expect, test } from 'vitest';
import { formatDay } from './day.js';

const minute = 60_000;
const day = 24 * 60 * minute;

const timeZone = 'America/Santiago';
/** 00:30 on Tuesday, Nov 17, 2026 in Santiago, which is 03:30 UTC the same day. */
const now = Date.UTC(2026, 10, 17, 3, 30);

const capital = (text: string, locale: string) =>
	text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/** "Today", "Yesterday" or "Tomorrow" as `Intl` words them, with a capital first letter. */
const near = (days: -1 | 0 | 1, locale = 'en') =>
	capital(
		new Intl.RelativeTimeFormat(locale, { style: 'long', numeric: 'auto' }).format(days, 'day'),
		locale
	);

/** The weekday and date of `value` in Santiago, with a capital first letter. */
const date = (value: number, year: boolean, locale = 'en') =>
	capital(
		new Intl.DateTimeFormat(locale, {
			weekday: 'long',
			month: 'short',
			day: 'numeric',
			year: year ? 'numeric' : undefined,
			timeZone
		}).format(value),
		locale
	);

const label = (value: number, locale = 'en') => formatDay(value, now, locale, { timeZone });

test('labels the calendar day of the value against the day of now in the time zone, with a capital first letter in the locale', () => {
	// 23:30 the evening before in Santiago, though the same UTC day as now.
	expect(label(now - 60 * minute)).toBe(near(-1));
	expect(label(now + 30 * minute)).toBe(near(0));
	expect(label(now + day)).toBe(near(1));
	expect(label(now - 3 * day)).toBe(date(now - 3 * day, false));
	const lastYear = Date.UTC(2025, 10, 15, 15);
	expect(label(lastYear)).toBe(date(lastYear, true));

	// The words of es-CL start in lowercase, the weekday too, and the label starts with a capital.
	const yesterday = new Intl.RelativeTimeFormat('es-CL', { numeric: 'auto' }).format(-1, 'day');
	expect(near(-1, 'es-CL')).not.toBe(yesterday);
	expect(label(now - 60 * minute, 'es-CL')).toBe(near(-1, 'es-CL'));
	expect(label(now - 3 * day, 'es-CL')).toBe(date(now - 3 * day, false, 'es-CL'));
});

test('an invalid value or now formats as an empty string', () => {
	expect(label(1e16)).toBe('');
	expect(formatDay(now, Number.NaN, 'en', { timeZone })).toBe('');
});
