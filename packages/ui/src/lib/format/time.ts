import { dateFormat, epoch } from './intl.js';

/** The hour and minute, what `formatTime` shows without options. */
export const defaultTimeFormat: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

/**
 * A point in time, a `Date` or epoch milliseconds, with `Intl.DateTimeFormat`. Defaults to the hour
 * and minute; pass `timeZone` when the page renders on a server.
 */
export function formatTime(
	value: Date | number,
	locale: string,
	options: Intl.DateTimeFormatOptions = defaultTimeFormat
) {
	const ms = epoch(value);
	if (!Number.isFinite(ms)) return '';
	return dateFormat(locale, options).format(ms);
}
