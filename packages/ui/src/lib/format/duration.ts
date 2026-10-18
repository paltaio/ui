type Unit = 'hour' | 'minute' | 'second';
type Display = 'short' | 'long';

const numberFormats = new Map<string, Intl.NumberFormat>();
const listFormats = new Map<string, Intl.ListFormat>();

function formatUnit(value: number, unit: Unit, display: Display, locale: string) {
	const key = `${locale} ${unit} ${display}`;
	let format = numberFormats.get(key);
	if (!format) {
		format = new Intl.NumberFormat(locale, {
			style: 'unit',
			unit,
			unitDisplay: display,
			maximumFractionDigits: 1
		});
		numberFormats.set(key, format);
	}
	return format.format(value);
}

function formatParts(parts: [number, Unit][], display: Display, locale: string) {
	const key = `${locale} ${display}`;
	let format = listFormats.get(key);
	if (!format) {
		format = new Intl.ListFormat(locale, { type: 'unit', style: display });
		listFormats.set(key, format);
	}
	return format.format(parts.map(([value, unit]) => formatUnit(value, unit, display, locale)));
}

/**
 * Splits a duration that rounds to at least a minute into minutes and seconds under an hour, and
 * hours and minutes from an hour on, leaving out a part that is 0.
 */
function largeParts(ms: number): [number, Unit][] {
	const seconds = Math.round(ms / 1000);
	const parts: [number, Unit][] = [];
	if (seconds < 3_600) {
		parts.push([Math.floor(seconds / 60), 'minute']);
		if (seconds % 60) parts.push([seconds % 60, 'second']);
	} else {
		const minutes = Math.round(ms / 60_000);
		parts.push([Math.floor(minutes / 60), 'hour']);
		if (minutes % 60) parts.push([minutes % 60, 'minute']);
	}
	return parts;
}

/**
 * Formats a duration in milliseconds, with short unit names. Under 10 seconds it shows tenths of a second, at least 0.1;
 * under a minute whole seconds; under an hour minutes and seconds; past that hours and minutes.
 * A second or minute part that is 0 is left out.
 */
export function formatDuration(ms: number, locale: string): string {
	const seconds = Math.round(ms / 1000);
	let parts: [number, Unit][];
	if (ms < 9_950) parts = [[Math.max(0.1, Math.round(ms / 100) / 10), 'second']];
	else if (seconds < 60) parts = [[seconds, 'second']];
	else parts = largeParts(ms);
	return formatParts(parts, 'short', locale);
}

/**
 * Formats a duration in milliseconds, with long unit names: whole seconds, at least 1, under a
 * minute; minutes and seconds under an hour; past that hours and minutes. A second or minute part
 * that is 0 is left out.
 */
export function formatDurationLong(ms: number, locale: string): string {
	const seconds = Math.max(1, Math.round(ms / 1000));
	const parts: [number, Unit][] = seconds < 60 ? [[seconds, 'second']] : largeParts(ms);
	return formatParts(parts, 'long', locale);
}
