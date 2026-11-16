import { BROWSER } from 'esm-env';
import { dateFormat } from '../format/intl.js';
import { dayToUtc, isDay, msPerDay, utcMidnight, utcToDay, type CalendarDay } from './days.js';

const msPerMinute = 60_000;
const msPerHour = 3_600_000;

/** The browser's IANA time zone, or `UTC` on the server. */
export const browserZone = (): string =>
	BROWSER ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';

/** Year, month (1 to 12), day, hour, minute and second of an instant in a zone. */
interface WallTime {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
	second: number;
}

const wallParts = ['year', 'month', 'day', 'hour', 'minute', 'second'] as const;

const isWallPart = (type: string): type is keyof WallTime =>
	wallParts.some((part) => part === type);

function wallTime(t: number, zone: string): WallTime {
	const format = dateFormat('en-US', {
		timeZone: zone,
		hourCycle: 'h23',
		era: 'short',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		second: 'numeric'
	});
	const time: WallTime = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
	let bc = false;
	for (const part of format.formatToParts(t)) {
		if (part.type === 'era') bc = part.value === 'BC';
		else if (isWallPart(part.type)) time[part.type] = Number(part.value);
	}
	if (bc) time.year = 1 - time.year;
	return time;
}

/** The wall time read as if it were UTC. */
const wallAsUtc = (time: WallTime) =>
	utcMidnight(time.year, time.month, time.day) +
	time.hour * msPerHour +
	time.minute * msPerMinute +
	time.second * 1000;

/** The zone's offset from UTC at `t`, in milliseconds. */
const offsetAt = (t: number, zone: string) =>
	wallAsUtc(wallTime(t, zone)) - Math.floor(t / 1000) * 1000;

/**
 * Every instant whose wall time in `zone` is `day` at `minutes` after midnight, sorted: none for a
 * time an offset change skips, two for one it repeats. It reads the offsets a day before and a day
 * after, so it holds while the offset changes at most once within a day either side of the time.
 */
export function instantsAt(day: CalendarDay, minutes: number, zone: string): number[] {
	const wall = dayToUtc(day) + minutes * msPerMinute;
	const found = new Set<number>();
	for (const near of [wall - msPerDay, wall + msPerDay]) {
		const t = wall - offsetAt(near, zone);
		if (wallAsUtc(wallTime(t, zone)) === wall) found.add(t);
	}
	return [...found].sort((a, b) => a - b);
}

/**
 * The first instant of `day` at `minutes` after midnight in `zone`. A time an offset change skips
 * lands as far past the change as it was into the gap.
 */
export function toInstant(day: CalendarDay, minutes: number, zone: string): number {
	const [first] = instantsAt(day, minutes, zone);
	if (first !== undefined) return first;
	const wall = dayToUtc(day) + minutes * msPerMinute;
	return wall - offsetAt(wall - msPerDay, zone);
}

/** The first instant of the day in the zone, which is later than midnight when midnight is skipped. */
export const dayStart = (day: CalendarDay, zone: string) => toInstant(day, 0, zone);

/** The first instant after the day in the zone: the next day's start, also for 9999-12-31. */
export const nextDayStart = (day: CalendarDay, zone: string) => toInstant(day, 24 * 60, zone);

export function dayOf(t: number, zone: string): CalendarDay {
	const time = wallTime(t, zone);
	return utcToDay(utcMidnight(time.year, time.month, time.day));
}

/**
 * The start of the wall-clock minute that holds `t` in the zone, at `t`'s offset. A zone's offset
 * can have seconds, so this can be a UTC minute plus some seconds; when the offset changed part way
 * through that minute, the minute starts at the change.
 */
export function minuteStart(t: number, zone: string): number {
	const offset = offsetAt(t, zone);
	const remainder = (t + offset) % msPerMinute;
	const start = t - (remainder < 0 ? remainder + msPerMinute : remainder);
	if (offsetAt(start, zone) === offset) return start;
	// Binary search for the first instant after `start` at `t`'s offset; with at most one change a
	// minute there is one boundary.
	let before = start;
	let after = t;
	while (after - before > 1) {
		const middle = Math.floor((before + after) / 2);
		if (offsetAt(middle, zone) === offset) after = middle;
		else before = middle;
	}
	return after;
}

/** Minutes after midnight of the wall time of `t` in the zone. */
export function minutesOf(t: number, zone: string): number {
	const time = wallTime(t, zone);
	return time.hour * 60 + time.minute;
}

/** The instants on the day in the zone at which a UTC hour starts, sorted. */
export function hourSteps(day: CalendarDay, zone: string): number[] {
	const end = nextDayStart(day, zone);
	const steps: number[] = [];
	for (let t = Math.ceil(dayStart(day, zone) / msPerHour) * msPerHour; t < end; t += msPerHour) {
		steps.push(t);
	}
	return steps;
}

/** A number in the range of `Date` whose day in the zone is in the years 0001 to 9999. */
export const isDayInstant = (t: unknown, zone: string): t is number =>
	typeof t === 'number' && Math.abs(t) <= 8.64e15 && isDay(dayOf(t, zone));

/** `now` when it is an instant in the years 0001 to 9999 in the zone, else the clock. */
export const instantOrClock = (now: number | undefined, zone: string) =>
	isDayInstant(now, zone) ? now : Date.now();

/**
 * The day in `timeZone` of the instant `now` (epoch milliseconds); the clock stands in when `now`
 * is undefined or its day is not in the years 0001 to 9999.
 */
export const today = (now?: number, timeZone = browserZone()) =>
	dayOf(instantOrClock(now, timeZone), timeZone);

/** The last millisecond of the day in the zone. */
export const endOfDay = (day: CalendarDay, timeZone = browserZone()) =>
	nextDayStart(day, timeZone) - 1;
