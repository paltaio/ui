import type { CalendarDay } from '../../dates/days.js';
import {
	dayOf,
	dayStart,
	hourSteps,
	instantsAt,
	minuteStart,
	minutesOf,
	nextDayStart
} from '../../dates/zones.js';
import type { DayRange } from '../calendar/types.js';
import { floorStep, stepMs } from './shared.js';
import type { DateRangeStep } from './types.js';

/** `HH:mm` of minutes after midnight. */
const clock = (minutes: number) =>
	`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Minutes after midnight of `HH:mm`, or `null` for anything else. */
function minutesOfClock(value: string): number | null {
	const match = /^(\d{2}):(\d{2})$/.exec(value);
	if (!match) return null;
	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

/** Why a time field cannot be applied, as a message key. */
type TimeError = 'timeMissing' | 'timeNotOnDay';

/**
 * One time field of the draft: From, which defaults to the first step of its day, or To, which
 * defaults to the last. At its default it follows the day. It is edited once the user changes it,
 * or when the draft is built from a range whose time it holds (see `hold`), and then holds its own
 * time.
 */
export class DraftTime {
	readonly #draft: RangeDraft;
	#edited = $state(false);
	/** Minute steps: the `HH:mm` the field holds once edited. */
	#time = $state('');
	/**
	 * Minute steps: the instant the field holds, from the offset radio or `hold`; cleared when its
	 * time changes or it moves to another day.
	 */
	#offset: number | null = $state(null);
	/** Hour steps: the option the field holds once edited. */
	#instant: number | null = $state(null);

	readonly day: CalendarDay | null;
	/** Hour steps: the instants of the day at which a UTC hour starts. */
	readonly steps: number[];
	/** Minute steps: the `HH:mm` shown, the default of the day until the field is edited. */
	readonly clock: string;
	/** Minute steps: every instant of the time shown on the day, two for a repeated time. */
	readonly instants: number[];
	/** The instant the field names, or `null` while it names none. */
	readonly value: number | null;
	readonly error: TimeError | null;

	constructor(draft: RangeDraft, last: boolean) {
		this.#draft = draft;
		this.day = $derived((last ? draft.days?.end : draft.days?.start) ?? null);
		this.steps = $derived(
			this.day === null || draft.step !== 'hour' ? [] : hourSteps(this.day, draft.zone)
		);
		this.clock = $derived.by(() => {
			if (this.#edited || this.day === null) return this.#time;
			const edge = last
				? minuteStart(nextDayStart(this.day, draft.zone) - 1, draft.zone)
				: dayStart(this.day, draft.zone);
			return clock(minutesOf(edge, draft.zone));
		});
		this.instants = $derived.by(() => {
			const minutes = minutesOfClock(this.clock);
			if (this.day === null || draft.step !== 'minute' || minutes === null) return [];
			const zone = draft.zone;
			const found = instantsAt(this.day, minutes, zone);
			// A minute can start part way through, at an offset change. The instant the field holds, or
			// an untouched From's day start, counts when it starts such a minute at the clock's time.
			const held = this.#edited ? this.#offset : last ? null : dayStart(this.day, zone);
			if (
				held === null ||
				found.includes(held) ||
				dayOf(held, zone) !== this.day ||
				minutesOf(held, zone) !== minutes ||
				minuteStart(held, zone) !== held
			) {
				return found;
			}
			return [...found, held].sort((a, b) => a - b);
		});
		this.value = $derived.by(() => {
			if (this.day === null) return null;
			if (draft.step === 'hour') {
				if (this.#edited) return this.#instant;
				return (last ? this.steps.at(-1) : this.steps[0]) ?? null;
			}
			if (this.#offset !== null && this.instants.includes(this.#offset)) return this.#offset;
			// At its default, To names the day's last minute, so of a repeated time the later one.
			return (last && !this.#edited ? this.instants.at(-1) : this.instants[0]) ?? null;
		});
		this.error = $derived.by(() => {
			if (this.day === null || draft.step !== 'minute') return null;
			if (minutesOfClock(this.clock) === null) return 'timeMissing';
			return this.instants.length === 0 ? 'timeNotOnDay' : null;
		});
	}

	setClock(value: string) {
		this.#time = value;
		this.#offset = null;
		this.#edited = true;
	}

	setOffset(instant: number) {
		this.#time = this.clock;
		this.#offset = instant;
		this.#edited = true;
	}

	setInstant(instant: number) {
		this.#instant = instant;
		this.#edited = true;
	}

	/**
	 * Holds `t` on `day`, edited: in minute steps the minute that holds `t`, in hour steps `t` itself
	 * when it is one of the day's steps. Any other `t` in hour steps leaves the field at its default.
	 */
	hold(t: number, day: CalendarDay) {
		const zone = this.#draft.zone;
		if (this.#draft.step === 'minute') {
			const minute = minuteStart(t, zone);
			this.#time = clock(minutesOf(minute, zone));
			this.#offset = minute;
			this.#edited = true;
			return;
		}
		if (hourSteps(day, zone).includes(t)) this.setInstant(t);
	}

	/**
	 * A new day for the field. In minute steps the offset choice is cleared, so a repeated time takes
	 * its earlier instant, or its later one on a To at its default. In hour steps an edited field
	 * takes the option of the new day at the same wall time, the earlier of a repeated pair, or else
	 * goes back to its default.
	 */
	moveTo(day: CalendarDay) {
		this.#offset = null;
		if (this.#draft.step !== 'hour' || !this.#edited || this.#instant === null) return;
		const zone = this.#draft.zone;
		const minutes = minutesOf(this.#instant, zone);
		const match = hourSteps(day, zone).find((t) => minutesOf(t, zone) === minutes);
		if (match === undefined) this.#edited = false;
		else this.#instant = match;
	}
}

/** The days and times of a custom range before Apply. */
export class RangeDraft {
	readonly step: DateRangeStep;
	/** The IANA zone the days and times are in. */
	readonly zone: string;
	days: DayRange | undefined = $state();
	readonly from: DraftTime;
	readonly to: DraftTime;
	/**
	 * The end of the range: the start of the minute after To's, which an offset change can make
	 * short, or the UTC hour after To's; `null` with no end day, or while To names no instant, as
	 * for an empty or skipped time.
	 */
	readonly end: number | null;
	/** Whether the end comes at or before the start. */
	readonly endsBeforeStart: boolean;
	/** Whether a range with no end day starts after now. */
	readonly startsAfterNow: boolean;
	readonly canApply: boolean;

	constructor(step: DateRangeStep, zone: string, now: () => number = Date.now) {
		this.step = step;
		this.zone = zone;
		const from = (this.from = new DraftTime(this, false));
		const to = (this.to = new DraftTime(this, true));
		const hasEnd = () => (this.days?.end ?? null) !== null;
		this.end = $derived.by(() => {
			if (!hasEnd() || to.value === null) return null;
			return step === 'minute'
				? minuteStart(to.value + stepMs.minute, zone)
				: to.value + stepMs.hour;
		});
		this.endsBeforeStart = $derived(
			from.value !== null && this.end !== null && this.end <= from.value
		);
		this.startsAfterNow = $derived(!hasEnd() && from.value !== null && from.value > now());
		this.canApply = $derived(
			from.value !== null &&
				(!hasEnd() || (to.value !== null && !this.endsBeforeStart)) &&
				!this.startsAfterNow
		);
	}

	/**
	 * Takes a range's days and times, edited. In minute steps From holds the minute of the start, on
	 * that minute's day. In hour steps From's day is the start's, and From holds the start only when
	 * the start is one of that day's steps. To holds the step that holds `end - 1`, on that step's
	 * day: in a `:30` or `:45` zone the hour that holds `end - 1` can start on the day before
	 * `end - 1`. When that day comes before From's, the end day is From's and To is at its default.
	 * No range, or a range with no start, sets no days and leaves both fields at their defaults.
	 */
	build(range: { start: number | null; end: number | null } | undefined) {
		if (!range || range.start === null) return;
		const zone = this.zone;
		const start = dayOf(this.step === 'hour' ? range.start : minuteStart(range.start, zone), zone);
		const last = range.end === null ? null : floorStep(range.end - 1, this.step, zone);
		const lastDay = last === null ? null : dayOf(last, zone);
		const early = lastDay !== null && lastDay < start;
		this.days = { start, end: early ? start : lastDay };
		this.from.hold(range.start, start);
		if (last !== null && lastDay !== null && !early) this.to.hold(last, lastDay);
	}

	setDays(days: DayRange) {
		const before = this.days;
		this.days = days;
		if (days.start !== before?.start) this.from.moveTo(days.start);
		if (days.end !== null && days.end !== (before?.end ?? null)) this.to.moveTo(days.end);
	}
}
