import { numberFormat } from './intl.js';

export interface CountOptions {
	/** Short form with one fraction digit, such as "38.4K". Defaults to `false`. */
	compact?: boolean;
}

const compactOptions: Intl.NumberFormatOptions = { notation: 'compact', maximumFractionDigits: 1 };

/** A count with the locale's digit grouping, "38,400", or in compact form, "38.4K". */
export function formatCount(value: number, locale: string, { compact = false }: CountOptions = {}) {
	if (!Number.isFinite(value)) return '';
	return numberFormat(locale, compact ? compactOptions : {}).format(value);
}
