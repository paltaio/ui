/**
 * The value clamped to `[min, max]`, and its place in the range from 0 to 1. A value that is not a
 * finite number counts as `min`. When `max <= min` the value is `min` and the fraction is 0.
 */
export function locate(value: number, min: number, max: number) {
	if (!(max > min) || !Number.isFinite(value)) return { value: min, fraction: 0 };
	const clamped = Math.min(Math.max(value, min), max);
	return { value: clamped, fraction: (clamped - min) / (max - min) };
}

/** The fraction as a whole percent in the locale. */
export const percent = (fraction: number, locale: string) =>
	new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(fraction);
