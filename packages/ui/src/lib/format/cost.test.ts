import { expect, test } from 'vitest';
import { formatCost } from './cost.js';

/** The currency's own minor-unit digits. */
const standard = (value: number, currency: string, locale = 'en') =>
	new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'symbol' }).format(
		value
	);

/** Two significant digits, for an amount under one minor unit. */
const small = (value: number, currency: string) =>
	new Intl.NumberFormat('en', {
		style: 'currency',
		currency,
		currencyDisplay: 'symbol',
		maximumSignificantDigits: 2
	}).format(value);

test('from one minor unit up, and at zero, an amount takes the currency digits', () => {
	expect(formatCost(0.5, 'USD', 'en')).toBe(standard(0.5, 'USD'));
	expect(formatCost(0.01, 'USD', 'en')).toBe(standard(0.01, 'USD'));
	expect(formatCost(0, 'USD', 'en')).toBe(standard(0, 'USD'));
});

test('under one minor unit an amount keeps two significant digits', () => {
	expect(small(0.0031, 'USD')).not.toBe(standard(0.0031, 'USD'));
	expect(formatCost(0.0031, 'USD', 'en')).toBe(small(0.0031, 'USD'));

	// The yen has no minor digits, so one yen is the minor unit.
	expect(small(0.3, 'JPY')).not.toBe(standard(0.3, 'JPY'));
	expect(formatCost(0.3, 'JPY', 'en')).toBe(small(0.3, 'JPY'));
});

test('a dollar amount names its currency where the local one also uses $', () => {
	const narrow = new Intl.NumberFormat('es-CL', {
		style: 'currency',
		currency: 'USD',
		currencyDisplay: 'narrowSymbol'
	}).format(12.5);
	expect(narrow).not.toBe(standard(12.5, 'USD', 'es-CL'));

	expect(formatCost(12.5, 'USD', 'es-CL')).toBe(standard(12.5, 'USD', 'es-CL'));
});
