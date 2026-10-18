import { expect, test } from 'vitest';
import { formatDuration, formatDurationLong } from './duration.js';

type Unit = 'hour' | 'minute' | 'second';

type Display = 'short' | 'long';

/** What a duration should read, built with `Intl` so it follows the engine's locale data. */
function expected(locale: string, display: Display, ...parts: [value: number, unit: Unit][]) {
	const formatted = parts.map(([value, unit]) =>
		new Intl.NumberFormat(locale, {
			style: 'unit',
			unit,
			unitDisplay: display,
			maximumFractionDigits: 1
		}).format(value)
	);
	return new Intl.ListFormat(locale, { type: 'unit', style: display }).format(formatted);
}

test('switches units at each boundary', () => {
	const cases: [ms: number, text: string][] = [
		[30, expected('en', 'short', [0.1, 'second'])],
		[9_940, expected('en', 'short', [9.9, 'second'])],
		[9_950, expected('en', 'short', [10, 'second'])],
		[59_000, expected('en', 'short', [59, 'second'])],
		[59_500, expected('en', 'short', [1, 'minute'])],
		[60_000, expected('en', 'short', [1, 'minute'])],
		[64_000, expected('en', 'short', [1, 'minute'], [4, 'second'])],
		[3_599_000, expected('en', 'short', [59, 'minute'], [59, 'second'])],
		[3_599_500, expected('en', 'short', [1, 'hour'])],
		[3_900_000, expected('en', 'short', [1, 'hour'], [5, 'minute'])]
	];

	for (const [ms, text] of cases) {
		expect(formatDuration(ms, 'en'), `${ms} ms`).toBe(text);
	}
});

test('follows the locale it is given', () => {
	const join = (locale: string) =>
		new Intl.ListFormat(locale, { type: 'unit', style: 'short' }).format(['A', 'B']);
	expect(join('fr')).not.toBe(join('en'));

	expect(formatDuration(420, 'fr')).toBe(expected('fr', 'short', [0.4, 'second']));
	expect(formatDuration(64_000, 'fr')).toBe(expected('fr', 'short', [1, 'minute'], [4, 'second']));
});

test('the long form rounds to whole seconds, at least 1, and moves to minutes at 59.5 s', () => {
	const cases: [ms: number, text: string][] = [
		[300, expected('en', 'long', [1, 'second'])],
		[12_400, expected('en', 'long', [12, 'second'])],
		[12_600, expected('en', 'long', [13, 'second'])],
		[59_000, expected('en', 'long', [59, 'second'])],
		[59_500, expected('en', 'long', [1, 'minute'])]
	];

	for (const [ms, text] of cases) {
		expect(formatDurationLong(ms, 'en'), `${ms} ms`).toBe(text);
	}
});

test('the long form follows the locale it is given', () => {
	expect(expected('fr', 'long', [1, 'minute'], [4, 'second'])).not.toBe(
		expected('en', 'long', [1, 'minute'], [4, 'second'])
	);

	expect(formatDurationLong(64_000, 'fr')).toBe(
		expected('fr', 'long', [1, 'minute'], [4, 'second'])
	);
});
