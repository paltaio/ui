import { dateFormat, epoch, relativeFormat } from './intl.js';

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;

export interface RelativeTimeOptions {
	/** Defaults to `'narrow'`, "2m ago". */
	style?: Intl.RelativeTimeFormatStyle;
	/** Milliseconds from `now` at which the text becomes a date. Defaults to 48 hours. */
	threshold?: number;
	/** The time zone of the date past `threshold`. Defaults to the runtime's. */
	timeZone?: string;
}

/** Rounds half away from zero, so a time as far in the past as in the future reads the same. */
const round = (value: number) => Math.sign(value) * Math.round(Math.abs(value));

/**
 * How far `value` is from `now`, both a `Date` or epoch milliseconds: "now" under 45 seconds,
 * whole minutes under 45 minutes, hours under 48 hours, 24-hour days under `threshold` when it is
 * over 48 hours, and from there the date, with the year when it is not the year of `now`.
 */
export function formatRelativeTime(
	value: Date | number,
	now: Date | number,
	locale: string,
	{ style = 'narrow', threshold = 48 * hour, timeZone }: RelativeTimeOptions = {}
): string {
	const at = epoch(value);
	const from = epoch(now);
	if (!Number.isFinite(at) || !Number.isFinite(from)) return '';
	const distance = at - from;
	const size = Math.abs(distance);
	if (size >= threshold) {
		const year = dateFormat('en', { year: 'numeric', timeZone });
		const withYear = year.format(at) !== year.format(from);
		return dateFormat(locale, {
			month: 'short',
			day: 'numeric',
			year: withYear ? 'numeric' : undefined,
			timeZone
		}).format(at);
	}
	const format = relativeFormat(locale, style);
	if (size < 45 * second) return format.format(0, 'second');
	if (size < 45 * minute) return format.format(round(distance / minute), 'minute');
	if (size < 48 * hour) return format.format(round(distance / hour), 'hour');
	// A count of 24-hour spans, so never a calendar word such as "anteayer".
	return relativeFormat(locale, style, 'always').format(round(distance / day), 'day');
}
