import { expect, test } from 'vitest';
import { formatDuration } from './duration.js';

type Unit = 'hour' | 'minute' | 'second';

/** What a duration should read, built with `Intl` so it follows the engine's locale data. */
function expected(locale: string, ...parts: [value: number, unit: Unit][]) {
	const formatted = parts.map(([value, unit]) =>
		new Intl.NumberFormat(locale, {
			style: 'unit',
			unit,
			unitDisplay: 'short',
			maximumFractionDigits: 1
		}).format(value)
	);
	return new Intl.ListFormat(locale, { type: 'unit', style: 'short' }).format(formatted);
}

test('switches units at each boundary', () => {
	const cases: [ms: number, text: string][] = [
		[30, expected('en', [0.1, 'second'])],
		[9_940, expected('en', [9.9, 'second'])],
		[9_950, expected('en', [10, 'second'])],
		[59_000, expected('en', [59, 'second'])],
		[59_500, expected('en', [1, 'minute'])],
		[60_000, expected('en', [1, 'minute'])],
		[64_000, expected('en', [1, 'minute'], [4, 'second'])],
		[3_599_000, expected('en', [59, 'minute'], [59, 'second'])],
		[3_599_500, expected('en', [1, 'hour'])],
		[3_900_000, expected('en', [1, 'hour'], [5, 'minute'])]
	];

	for (const [ms, text] of cases) {
		expect(formatDuration(ms, 'en'), `${ms} ms`).toBe(text);
	}
});

test('follows the locale it is given', () => {
	const join = (locale: string) =>
		new Intl.ListFormat(locale, { type: 'unit', style: 'short' }).format(['A', 'B']);
	expect(join('fr')).not.toBe(join('en'));

	expect(formatDuration(420, 'fr')).toBe(expected('fr', [0.4, 'second']));
	expect(formatDuration(64_000, 'fr')).toBe(expected('fr', [1, 'minute'], [4, 'second']));
});
