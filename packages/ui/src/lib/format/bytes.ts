import { numberFormat } from './intl.js';

const units = ['kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

/**
 * A byte count in decimal units: under 1000 in bytes with the unit's long name, "512 bytes";
 * from 1000 in the smallest unit that keeps it under 1000 once rounded to one decimal, "1.2 MB",
 * and "1 MB" for 999,950 bytes.
 */
export function formatBytes(bytes: number, locale: string): string {
	if (!Number.isFinite(bytes)) return '';
	if (bytes < 1000) {
		return numberFormat(locale, { style: 'unit', unit: 'byte', unitDisplay: 'long' }).format(bytes);
	}
	let value = bytes / 1000;
	let index = 0;
	while (Math.round(value * 10) >= 10_000 && index < units.length - 1) {
		value /= 1000;
		index += 1;
	}
	return numberFormat(locale, {
		style: 'unit',
		unit: units[index],
		unitDisplay: 'short',
		maximumFractionDigits: 1
	}).format(value);
}
