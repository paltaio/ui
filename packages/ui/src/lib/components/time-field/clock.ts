import { dateFormat, numberFormat } from '../../format/intl.js';
import type { TimeFieldHourCycle } from './types.js';

export type Part = 'hour' | 'minute' | 'dayPeriod';
export type HourCycle = 'h11' | 'h12' | 'h23';

/** A child of the time span: the hour, the minute, or the literal between them. */
export type TimeItem = { kind: 'hour' } | { kind: 'minute' } | { kind: 'literal'; text: string };

/** A child of the row: the day period, a literal beside it, or the time span. */
export type RowItem =
	| { kind: 'dayPeriod' }
	| { kind: 'literal'; text: string }
	| { kind: 'time'; items: TimeItem[] };

/** What a locale and an hour cycle give a time field. */
export interface Clock {
	readonly locale: string;
	readonly cycle: HourCycle;
	/** The row's children in the order `formatToParts` gives them. */
	readonly row: readonly RowItem[];
	/** The segments in DOM order. */
	readonly parts: readonly Part[];
	/** The names of the day periods of 00:00 and 12:00. */
	readonly periods: readonly [string, string];
	readonly collator: Intl.Collator;
	/** The locale's digits, 0 to 9. */
	readonly digits: readonly string[];
}

const clocks = new Map<string, Clock>();

/** Every formatted time is a wall time: a fixed day in UTC, which skips no hour. */
export const at = (hour: number, minute = 0) => Date.UTC(2000, 0, 1, hour, minute);

function cycleOf(locale: string, hourCycle: TimeFieldHourCycle | undefined): HourCycle {
	if (hourCycle === 24) return 'h23';
	const options: Intl.DateTimeFormatOptions =
		hourCycle === 12 ? { hour: 'numeric', hour12: true } : { hour: 'numeric' };
	const resolved = dateFormat(locale, options).resolvedOptions().hourCycle;
	return resolved === 'h11' || resolved === 'h12' ? resolved : 'h23';
}

function rowOf(locale: string, cycle: HourCycle): RowItem[] {
	const parts = dateFormat(locale, {
		hour: 'numeric',
		minute: '2-digit',
		hourCycle: cycle,
		timeZone: 'UTC'
	}).formatToParts(at(15, 5));
	const item = (part: Intl.DateTimeFormatPart): RowItem | TimeItem | null => {
		if (part.type === 'hour' || part.type === 'minute' || part.type === 'dayPeriod') {
			return { kind: part.type };
		}
		return part.type === 'literal' ? { kind: 'literal', text: part.value } : null;
	};
	const first = parts.findIndex((part) => part.type === 'hour' || part.type === 'minute');
	const last = parts.findLastIndex((part) => part.type === 'hour' || part.type === 'minute');
	const outside = (list: Intl.DateTimeFormatPart[]) =>
		list.map(item).filter((entry): entry is RowItem => entry !== null);
	const time = parts
		.slice(first, last + 1)
		.map(item)
		.filter((entry): entry is TimeItem => entry !== null && entry.kind !== 'dayPeriod');
	return [
		...outside(parts.slice(0, first)),
		{ kind: 'time', items: time },
		...outside(parts.slice(last + 1))
	];
}

function periodName(locale: string, hour: number) {
	const part = dateFormat(locale, { hour: 'numeric', hourCycle: 'h12', timeZone: 'UTC' })
		.formatToParts(at(hour))
		.find((entry) => entry.type === 'dayPeriod');
	return part?.value ?? (hour < 12 ? 'AM' : 'PM');
}

/** The segments of a row, in the order of its children. */
export function partsOf(row: readonly RowItem[]): Part[] {
	return row.flatMap((entry): Part[] =>
		entry.kind === 'time'
			? entry.items.flatMap((item) => (item.kind === 'literal' ? [] : [item.kind]))
			: entry.kind === 'dayPeriod'
				? ['dayPeriod']
				: []
	);
}

/** The clock of a locale and an `hourCycle` prop, cached. */
export function clockOf(locale: string, hourCycle: TimeFieldHourCycle | undefined): Clock {
	const key = `${locale} ${hourCycle ?? ''}`;
	let clock = clocks.get(key);
	if (clock) return clock;
	const cycle = cycleOf(locale, hourCycle);
	const row = rowOf(locale, cycle);
	const digits = numberFormat(locale, { useGrouping: false });
	clock = {
		locale,
		cycle,
		row,
		parts: partsOf(row),
		periods: [periodName(locale, 0), periodName(locale, 12)],
		collator: new Intl.Collator(locale, { sensitivity: 'base' }),
		digits: Array.from({ length: 10 }, (_, digit) => digits.format(digit))
	};
	clocks.set(key, clock);
	return clock;
}

/** The digit a character stands for: ASCII, fullwidth, or one of the locale's digits. */
export function digitOf(clock: Clock, char: string): number | null {
	if (char >= '0' && char <= '9') return char.charCodeAt(0) - 48;
	const code = char.charCodeAt(0);
	if (char.length === 1 && code >= 0xff10 && code <= 0xff19) return code - 0xff10;
	const index = clock.digits.indexOf(char);
	return index === -1 ? null : index;
}

/** Minutes after midnight of an `HH:mm` value, or null for any other string. */
export function parseValue(value: string): number | null {
	const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** `HH:mm` of minutes after midnight. */
export function format(minutes: number) {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** The formatter of a time or an hour in the locale and cycle, for names and descriptions. */
export const timeFormat = (clock: Clock, minute: boolean) =>
	dateFormat(clock.locale, {
		hour: 'numeric',
		...(minute ? { minute: '2-digit' } : {}),
		hourCycle: clock.cycle,
		timeZone: 'UTC'
	});
