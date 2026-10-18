type Unit = 'hour' | 'minute' | 'second';

const numberFormats = new Map<string, Intl.NumberFormat>();
const listFormats = new Map<string, Intl.ListFormat>();

function formatUnit(value: number, unit: Unit, locale: string) {
	const key = `${locale} ${unit}`;
	let format = numberFormats.get(key);
	if (!format) {
		format = new Intl.NumberFormat(locale, {
			style: 'unit',
			unit,
			unitDisplay: 'short',
			maximumFractionDigits: 1
		});
		numberFormats.set(key, format);
	}
	return format.format(value);
}

function formatList(parts: string[], locale: string) {
	let format = listFormats.get(locale);
	if (!format) {
		format = new Intl.ListFormat(locale, { type: 'unit', style: 'short' });
		listFormats.set(locale, format);
	}
	return format.format(parts);
}

/**
 * Formats a duration in milliseconds, with short unit names. Under 10 seconds it shows tenths of a second, at least 0.1;
 * under a minute whole seconds; under an hour minutes and seconds; past that hours and minutes.
 * A second or minute part that is 0 is left out.
 */
export function formatDuration(ms: number, locale: string): string {
	const parts: [number, Unit][] = [];
	const seconds = Math.round(ms / 1000);
	if (ms < 9_950) {
		parts.push([Math.max(0.1, Math.round(ms / 100) / 10), 'second']);
	} else if (seconds < 60) {
		parts.push([seconds, 'second']);
	} else if (seconds < 3_600) {
		parts.push([Math.floor(seconds / 60), 'minute']);
		if (seconds % 60) parts.push([seconds % 60, 'second']);
	} else {
		const minutes = Math.round(ms / 60_000);
		parts.push([Math.floor(minutes / 60), 'hour']);
		if (minutes % 60) parts.push([minutes % 60, 'minute']);
	}
	return formatList(
		parts.map(([value, unit]) => formatUnit(value, unit, locale)),
		locale
	);
}
