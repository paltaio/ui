import { expect, test } from 'vitest';
import { formatCount } from './count.js';

test('a standard count groups digits in the locale it is given', () => {
	expect(formatCount(38_400, 'de')).toBe(new Intl.NumberFormat('de').format(38_400));
});

test('a compact count keeps one fraction digit', () => {
	const oneDigit = new Intl.NumberFormat('en', {
		notation: 'compact',
		maximumFractionDigits: 1
	}).format(38_400);
	expect(oneDigit).not.toBe(new Intl.NumberFormat('en', { notation: 'compact' }).format(38_400));

	expect(formatCount(38_400, 'en', { compact: true })).toBe(oneDigit);
});

test('a value that is not a finite number formats as an empty string', () => {
	expect(formatCount(Number.NaN, 'en')).toBe('');
});
