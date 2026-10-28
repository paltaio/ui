import { numberFormat } from './intl.js';

/**
 * An amount of money in a currency, an ISO 4217 code. From one minor unit of the currency up, and
 * at 0, it has the currency's own fraction digits, "$12.50"; under one minor unit it keeps two
 * significant digits, "$0.0031".
 */
export function formatCost(amount: number, currency: string, locale: string) {
	if (!Number.isFinite(amount)) return '';
	const options: Intl.NumberFormatOptions = {
		style: 'currency',
		currency,
		currencyDisplay: 'symbol'
	};
	const standard = numberFormat(locale, options);
	const minorUnit = 10 ** -(standard.resolvedOptions().maximumFractionDigits ?? 0);
	if (amount === 0 || Math.abs(amount) >= minorUnit) return standard.format(amount);
	return numberFormat(locale, { ...options, maximumSignificantDigits: 2 }).format(amount);
}
