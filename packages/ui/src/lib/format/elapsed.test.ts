import { expect, test } from 'vitest';
import { formatElapsed } from './elapsed.js';

type Unit = 'day' | 'hour' | 'minute' | 'second';
type Style = 'narrow' | 'short' | 'long';

/** One unit as `Intl.NumberFormat` writes it, with two digits when `padded`. */
const unit = (locale: string, style: Style, value: number, name: Unit, padded = false) =>
	new Intl.NumberFormat(locale, {
		style: 'unit',
		unit: name,
		unitDisplay: style,
		minimumIntegerDigits: padded ? 2 : 1
	}).format(value);

/** What a span should read, built with `Intl` so it follows the engine's locale data. */
const join = (locale: string, style: Style, ...units: string[]) =>
	new Intl.ListFormat(locale, { type: 'unit', style }).format(units);

const narrow = (value: number, name: Unit, padded = false) =>
	unit('en', 'narrow', value, name, padded);

test('shows two units, the largest first, truncated, with the second padded to two digits when it is minutes or seconds', () => {
	expect(narrow(5, 'second', true)).not.toBe(narrow(5, 'second'));

	const cases: [ms: number, text: string][] = [
		[59_999, join('en', 'narrow', narrow(59, 'second'))],
		[60_000, join('en', 'narrow', narrow(1, 'minute'), narrow(0, 'second', true))],
		[252_000, join('en', 'narrow', narrow(4, 'minute'), narrow(12, 'second', true))],
		[245_000, join('en', 'narrow', narrow(4, 'minute'), narrow(5, 'second', true))],
		[3_599_999, join('en', 'narrow', narrow(59, 'minute'), narrow(59, 'second', true))],
		[3_600_000, join('en', 'narrow', narrow(1, 'hour'), narrow(0, 'minute', true))],
		[3_780_000, join('en', 'narrow', narrow(1, 'hour'), narrow(3, 'minute', true))],
		[86_399_999, join('en', 'narrow', narrow(23, 'hour'), narrow(59, 'minute', true))],
		[86_400_000, join('en', 'narrow', narrow(1, 'day'), narrow(0, 'hour'))],
		[187_200_000, join('en', 'narrow', narrow(2, 'day'), narrow(4, 'hour'))],
		[-5_000, join('en', 'narrow', narrow(0, 'second'))]
	];

	for (const [ms, text] of cases) {
		expect(formatElapsed(ms, 'en'), `${ms} ms`).toBe(text);
	}
	expect(formatElapsed(Number.NaN, 'en')).toBe('');
	expect(formatElapsed(Number.POSITIVE_INFINITY, 'en')).toBe('');
});

test('the short and long styles take the same units unpadded, and the text follows the locale', () => {
	expect(formatElapsed(3_780_000, 'en', { style: 'long' })).toBe(
		join('en', 'long', unit('en', 'long', 1, 'hour'), unit('en', 'long', 3, 'minute'))
	);
	expect(formatElapsed(245_000, 'en', { style: 'short' })).toBe(
		join('en', 'short', unit('en', 'short', 4, 'minute'), unit('en', 'short', 5, 'second'))
	);

	const fr = join(
		'fr',
		'narrow',
		unit('fr', 'narrow', 4, 'minute'),
		unit('fr', 'narrow', 12, 'second', true)
	);
	expect(fr).not.toBe(formatElapsed(252_000, 'en'));
	expect(formatElapsed(252_000, 'fr')).toBe(fr);
});
