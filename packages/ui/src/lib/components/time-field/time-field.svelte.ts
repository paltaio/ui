import { digitOf, format, parseValue, type Clock, type Part } from './clock.js';

/** The result of an edit: `next` when focus moves on to the next segment. */
export type Move = 'next' | null;

/** The keys that step a segment. */
export type StepKey = 'ArrowUp' | 'ArrowDown' | 'PageUp' | 'PageDown' | 'Home' | 'End';

const separator = /^[:.\s]$/u;

/** Steps `value` by `step` inside `min` to `max`, going round at either end. */
function cycleValue(value: number, step: number, min: number, max: number) {
	const size = max - min + 1;
	return ((((value - min + step) % size) + size) % size) + min;
}

/** The next multiple of 15 from `minute` in the direction of `step`, going round past 59 or 0. */
function quarter(minute: number, step: 1 | -1) {
	const next = step > 0 ? Math.floor(minute / 15) * 15 + 15 : Math.ceil(minute / 15) * 15 - 15;
	return (next + 60) % 60;
}

/** The segments of a time field and the value they produce. */
export class TimeFieldState {
	hour: number | null = $state(null);
	minute: number | null = $state(null);
	dayPeriod: 0 | 1 | null = $state(null);
	clock: Clock;
	/**
	 * The value the segments last produced or were set from, `''` for one that is no time. A value
	 * from outside that equals it is an echo and changes nothing.
	 */
	held = '';
	/** The digits the next typed digit extends, `''` when it starts the segment over. */
	#buffer = '';

	constructor(value: string, clock: Clock) {
		this.clock = $state.raw(clock);
		this.load(value, clock);
	}

	get twelve() {
		return this.clock.cycle !== 'h23';
	}

	/** Minutes after midnight, or null while a segment is empty. */
	get minutes() {
		const { hour, minute, dayPeriod } = this;
		if (hour === null || minute === null || (this.twelve && dayPeriod === null)) return null;
		return this.hours24(hour, dayPeriod ?? 0) * 60 + minute;
	}

	/** The value `HH:mm`, or `''` while a segment is empty. */
	get value() {
		const minutes = this.minutes;
		return minutes === null ? '' : format(minutes);
	}

	/** The lowest and highest value of a segment. */
	range(part: Part): [number, number] {
		if (part === 'minute') return [0, 59];
		if (part === 'dayPeriod') return [0, 1];
		const { cycle } = this.clock;
		return cycle === 'h12' ? [1, 12] : cycle === 'h11' ? [0, 11] : [0, 23];
	}

	/** The 24-hour hour of an hour in this cycle and a day period. */
	hours24(hour: number, dayPeriod: 0 | 1) {
		if (this.clock.cycle === 'h23') return hour;
		return (hour % 12) + dayPeriod * 12;
	}

	/** Sets every segment from `value`, or empties them for anything but `HH:mm`. */
	load(value: string, clock: Clock) {
		const minutes = parseValue(value);
		this.clock = clock;
		this.held = minutes === null ? '' : value;
		this.#buffer = '';
		this.set(minutes);
	}

	/** Sets every segment from minutes after midnight, or empties them. */
	set(minutes: number | null) {
		if (minutes === null) {
			this.hour = this.minute = this.dayPeriod = null;
			return;
		}
		const hours = Math.floor(minutes / 60);
		this.minute = minutes % 60;
		if (this.clock.cycle === 'h23') {
			this.hour = hours;
			this.dayPeriod = null;
		} else {
			this.hour = this.clock.cycle === 'h12' ? hours % 12 || 12 : hours % 12;
			this.dayPeriod = hours < 12 ? 0 : 1;
		}
	}

	/** Empties the typed digits, as focus on a segment does. */
	reset() {
		this.#buffer = '';
	}

	/** Types one character into the hour or the minute. */
	type(part: 'hour' | 'minute', char: string): Move {
		if (separator.test(char)) {
			if (this.#buffer === '') return null;
			this.#buffer = '';
			return 'next';
		}
		const digit = digitOf(this.clock, char);
		if (digit === null) return null;
		if (part === 'hour' && this.clock.cycle === 'h12') {
			// A first 0 waits for the digit after it; a second one starts over.
			if (this.#buffer === '' && digit === 0) {
				this.#buffer = '0';
				return null;
			}
			if (this.#buffer === '0') {
				this.#buffer = '';
				if (digit === 0) return null;
				this.hour = digit;
				return 'next';
			}
		}
		const max = this.range(part)[1];
		let typed = this.#buffer + digit;
		if (Number(typed) > max) typed = String(digit);
		this[part] = Number(typed);
		if (Number(typed + '0') > max || typed.length >= String(max).length) {
			this.#buffer = '';
			return 'next';
		}
		this.#buffer = typed;
		return null;
	}

	/** Matches typed text, without its leading white space, to a day period name, or `a` and `p`. */
	typePeriod(typed: string): Move {
		const text = typed.trimStart();
		const [midnight, noon] = this.clock.periods;
		const { collator } = this.clock;
		const starts = (name: string) =>
			text.length > 0 &&
			text.length <= name.length &&
			collator.compare(name.slice(0, text.length), text) === 0;
		let shared = 0;
		while (
			shared < Math.min(midnight.length, noon.length) &&
			collator.compare(midnight[shared], noon[shared]) === 0
		) {
			shared++;
		}
		const matches = (name: string) => starts(name) || (shared > 0 && starts(name.slice(shared)));
		const hits = [matches(midnight), matches(noon)];
		if (hits[0] && hits[1]) {
			this.dayPeriod = 0;
			return null;
		}
		if (hits[0] || hits[1]) {
			this.dayPeriod = hits[0] ? 0 : 1;
			return 'next';
		}
		const letter = text.toLowerCase();
		if (letter !== 'a' && letter !== 'p') return null;
		this.dayPeriod = letter === 'a' ? 0 : 1;
		return 'next';
	}

	/**
	 * Removes the last digit of the value's number, so `09` empties the segment, or empties the day
	 * period. Returns false when the segment is already empty.
	 */
	remove(part: Part): boolean {
		const current = this[part];
		if (current === null) return false;
		if (part === 'dayPeriod') {
			this.#buffer = '';
			this.dayPeriod = null;
			return true;
		}
		const rest = String(current).slice(0, -1);
		this[part] = rest === '' ? null : Number(rest);
		this.#buffer = rest;
		return true;
	}

	/** Up, Down, Page Up, Page Down, Home and End on a segment. */
	step(part: Part, key: StepKey) {
		this.#buffer = '';
		const [low, high] = this.range(part);
		if (key === 'Home' || key === 'End') {
			const end = key === 'End';
			if (part === 'hour' && this.clock.cycle === 'h12') this.hour = end ? 11 : 12;
			else this.setPart(part, end ? high : low);
			return;
		}
		const current = this[part];
		if (current === null) {
			this.setPart(part, part === 'hour' && this.clock.cycle === 'h12' ? 12 : low);
			return;
		}
		const page = key === 'PageUp' || key === 'PageDown';
		const step = key === 'ArrowUp' || key === 'PageUp' ? 1 : -1;
		if (part === 'dayPeriod') this.dayPeriod = current === 0 ? 1 : 0;
		else if (part === 'minute' && page) this.minute = quarter(current, step);
		else this.setPart(part, cycleValue(current, page ? step * 2 : step, low, high));
	}

	setPart(part: Part, value: number) {
		if (part === 'dayPeriod') this.dayPeriod = value === 0 ? 0 : 1;
		else this[part] = value;
	}

	/** Reads pasted text as a whole time, in minutes after midnight, or null. */
	parse(text: string): number | null {
		const normal = [...text.trim()]
			.map((char) => {
				const digit = digitOf(this.clock, char);
				return digit === null ? char : String(digit);
			})
			.join('');
		const match = /^(.*?)(\d{1,2})[:.](\d{2})(.*)$/su.exec(normal);
		if (!match) return null;
		const [, before, hours, minutes, after] = match;
		const hour = Number(hours);
		const minute = Number(minutes);
		if (minute > 59) return null;
		const around = [before.trim(), after.trim()].filter(Boolean);
		if (around.length === 0) return hour <= 23 ? hour * 60 + minute : null;
		if (around.length > 1) return null;
		const dayPeriod = this.#periodOf(around[0]);
		if (dayPeriod === null || hour < 1 || hour > 12) return null;
		return ((hour % 12) + dayPeriod * 12) * 60 + minute;
	}

	#periodOf(text: string): 0 | 1 | null {
		const [midnight, noon] = this.clock.periods;
		if (this.clock.collator.compare(text, midnight) === 0) return 0;
		if (this.clock.collator.compare(text, noon) === 0) return 1;
		const lower = text.toLowerCase();
		if (lower === 'a' || lower === 'am') return 0;
		if (lower === 'p' || lower === 'pm') return 1;
		return null;
	}
}
