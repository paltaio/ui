import { DEV } from 'esm-env';
import { untrack } from 'svelte';
import {
	addDays,
	addMonths,
	clampDay,
	dayOfWeek,
	firstDay,
	isDay,
	lastDay,
	monthOf,
	monthsBetween,
	shiftMonth,
	type CalendarDay,
	type CalendarMonth
} from '../../dates/days.js';
import { weekStart } from '../../dates/week.js';
import { today } from '../../dates/zones.js';
import { isComposing } from '../../keys/composition.js';
import type { DayRange } from './types.js';

export interface CalendarOptions {
	readonly min: CalendarDay | undefined;
	readonly max: CalendarDay | undefined;
	readonly months: 1 | 2;
	readonly locale: string;
	readonly now: number | undefined;
	readonly autofocus: boolean;
	/** Whether the selection is a range, with its in-between days and preview. */
	readonly range: boolean;
	/** The picked day as `start`, or the picked range. */
	readonly selection: DayRange | undefined;
	/** Called with an enabled day the user picks. */
	pick(day: CalendarDay): void;
}

/** The state of a day of a visible month, which its cell and button show. */
export interface DayState {
	disabled: boolean;
	today: boolean;
	/** In the selection: the day, every day of a range, or a range's start while it has no end. */
	selected: boolean;
	/** The day, or a range's start or end. */
	endpoint: boolean;
	/** The start of a range that has an end. */
	rangeStart: boolean;
	/** The end of a range. */
	rangeEnd: boolean;
	/** Strictly between the start and end of a range. */
	inRange: boolean;
	preview: boolean;
	/** The first day of the preview. */
	previewStart: boolean;
	/** The last day of the preview. */
	previewEnd: boolean;
	/** The focus day, whose button has `tabindex="0"`; it is in the tab order unless disabled. */
	stop: boolean;
}

const daySelector = '[data-slot="calendar-day"]';

/**
 * Warns in development about each prop that holds something other than a day, `undefined` or
 * `null`, and about a `min` after a `max` when both are days.
 */
export function warnInvalidDays(component: string, days: () => Record<string, unknown>) {
	if (!DEV) return;
	$effect(() => {
		const props = days();
		for (const [name, value] of Object.entries(props)) {
			if (value !== undefined && value !== null && !isDay(value)) {
				const ignored = name === 'value.start' ? 'the range is ignored' : 'is ignored';
				console.warn(`${component}: ${name} is not a day as YYYY-MM-DD and ${ignored}`);
			}
		}
		const { min, max } = props;
		if (isDay(min) && isDay(max) && min > max) console.warn(`${component}: min is after max`);
	});
}

/** A prop as a day, or `undefined` when it holds anything else. */
export const dayOrUndefined = (value: unknown) => (isDay(value) ? value : undefined);

/**
 * The days, view and focus of one calendar. The focus day is the one tab stop, none with `min`
 * after `max`; `#first` is the first visible month, and the visible months always show the focus
 * day.
 */
export class CalendarState {
	readonly #options: CalendarOptions;
	#root: HTMLElement | null = null;

	readonly min: CalendarDay;
	readonly max: CalendarDay;
	readonly today: CalendarDay;
	readonly weekStart: number;
	/** The day focus starts on: the value, or the range's start, else today, within the limits. */
	readonly startDay: CalendarDay;
	#focus: CalendarDay = $state('');
	readonly focusDay: CalendarDay;
	#first: CalendarMonth = $state('');
	/**
	 * Which way the view last moved: `next` to a later month, `previous` to an earlier one, `null`
	 * at mount and after `months` or the week's first day changes, which give the grid new cells
	 * without a move.
	 */
	#turn: 'next' | 'previous' | null = $state(null);
	readonly visible: CalendarMonth[];
	readonly previousDisabled: boolean;
	readonly nextDisabled: boolean;
	/**
	 * The last enabled day under a mouse or pen over the grids, or the day a key moved to, that a
	 * range without an end previews to. A pick, the pointer leaving the grids, or a start changed
	 * from outside while focus is outside the calendar, clears this day.
	 */
	#previewEnd: CalendarDay | null = $state(null);
	readonly preview: [CalendarDay, CalendarDay] | null;

	/** The value's start last seen, to tell a value set from outside from a pick. */
	#known: CalendarDay | undefined;
	#months: 1 | 2;
	/** The week's first day the grid last showed. */
	#shownWeekStart: number;
	/** Whether the next focus day takes DOM focus, after a key move. */
	#moveFocus = false;

	/** Call it during component init. */
	constructor(options: CalendarOptions) {
		this.#options = options;
		this.min = $derived(options.min ?? firstDay);
		this.max = $derived(options.max ?? lastDay);
		this.today = $derived(today(options.now));
		this.weekStart = $derived(weekStart(options.locale));
		this.startDay = $derived(clampDay(options.selection?.start ?? this.today, this.min, this.max));
		this.focusDay = $derived(clampDay(this.#focus, this.min, this.max));
		this.visible = $derived(
			Array.from({ length: options.months }, (_, index) => shiftMonth(this.#first, index))
		);
		this.previousDisabled = $derived(this.#first <= monthOf(this.min));
		this.nextDisabled = $derived((this.visible.at(-1) ?? '') >= monthOf(this.max));
		this.preview = $derived.by((): [CalendarDay, CalendarDay] | null => {
			const selection = options.selection;
			const end = this.#previewEnd;
			if (!options.range || !selection || selection.end !== null || end === null) return null;
			return selection.start < end ? [selection.start, end] : [end, selection.start];
		});
		this.#known = options.selection?.start;
		this.#months = options.months;
		this.#shownWeekStart = untrack(() => this.weekStart);
		this.#focus = this.startDay;
		this.#first = this.#mountView(this.focusDay);

		// Before the DOM updates: when the value's start changes from outside, the focus day resets to
		// the start day unless focus is in the calendar; a range whose end changes keeps the focus day.
		// The view moves to show the focus day, so its button exists.
		$effect.pre(() => {
			const start = this.#options.selection?.start;
			const months = this.#options.months;
			const weekStart = this.weekStart;
			void this.focusDay;
			untrack(() => {
				if (weekStart !== this.#shownWeekStart) {
					this.#shownWeekStart = weekStart;
					this.#turn = null;
				}
				if (start !== this.#known) {
					this.#known = start;
					if (!this.#root?.contains(document.activeElement)) {
						this.#focus = this.startDay;
						this.#previewEnd = null;
					}
				}
				if (months !== this.#months) {
					this.#months = months;
					this.#first = this.#mountView(this.focusDay);
					this.#turn = null;
				} else {
					this.#show(this.#reveal(this.#first, this.focusDay));
				}
			});
		});

		// After the DOM updates, so the button of a day in a new month exists.
		$effect(() => {
			const day = this.focusDay;
			if (!this.#moveFocus) return;
			this.#moveFocus = false;
			this.#root?.querySelector<HTMLElement>(`${daySelector}[data-day="${day}"]`)?.focus();
		});
	}

	get turn() {
		return this.#turn;
	}

	get autofocus() {
		return this.#options.autofocus;
	}

	get range() {
		return this.#options.range;
	}

	get months() {
		return this.#options.months;
	}

	get locale() {
		return this.#options.locale;
	}

	get selection() {
		return this.#options.selection;
	}

	/**
	 * The first month, at mount and when `months` changes: the month of `day`, or with two months the
	 * month before when the second would be past the month of `max`, unless that is before the month
	 * of `min`. With two months, 9999-12 is never the first, since no month follows it.
	 */
	#mountView(day: CalendarDay): CalendarMonth {
		const month = monthOf(day);
		if (this.#options.months === 2 && monthsBetween(month, monthOf(this.max)) < 1) {
			const before = shiftMonth(month, -1);
			if (before >= monthOf(this.min) || month === monthOf(lastDay)) return before;
		}
		return month;
	}

	/** Moves the view to start at `month`, and keeps which way it moved. */
	#show(month: CalendarMonth) {
		if (month === this.#first) return;
		this.#turn = month > this.#first ? 'next' : 'previous';
		this.#first = month;
	}

	/** The first month moved by the fewest months that show `day`. */
	#reveal(first: CalendarMonth, day: CalendarDay): CalendarMonth {
		const month = monthOf(day);
		const last = shiftMonth(first, this.#options.months - 1);
		if (month < first) return month;
		if (month > last) return shiftMonth(first, monthsBetween(last, month));
		return first;
	}

	state(day: CalendarDay): DayState {
		const preview = this.preview;
		const state: DayState = {
			disabled: day < this.min || day > this.max,
			today: day === this.today,
			selected: false,
			endpoint: false,
			rangeStart: false,
			rangeEnd: false,
			inRange: false,
			preview: preview !== null && day >= preview[0] && day <= preview[1],
			previewStart: preview !== null && day === preview[0],
			previewEnd: preview !== null && day === preview[1],
			stop: day === this.focusDay
		};
		const selection = this.#options.selection;
		if (!selection) return state;
		const { start, end } = selection;
		if (this.#options.range && end !== null) {
			state.selected = day >= start && day <= end;
			state.endpoint = day === start || day === end;
			state.rangeStart = day === start;
			state.rangeEnd = day === end;
			state.inRange = day > start && day < end;
		} else {
			state.selected = state.endpoint = day === start;
		}
		return state;
	}

	/** Moves the view and the focus day by `months`, unless that passes a limit. */
	page(months: number) {
		if (months < 0 ? this.previousDisabled : this.nextDisabled) return;
		this.#show(shiftMonth(this.#first, months));
		this.#focus = addMonths(this.focusDay, months);
	}

	#moveTo(day: CalendarDay) {
		const next = clampDay(day, this.min, this.max);
		this.#previewEnd = next;
		if (next === this.focusDay) return;
		this.#focus = next;
		this.#moveFocus = true;
	}

	#pick(day: CalendarDay) {
		this.#focus = day;
		this.#previewEnd = null;
		this.#options.pick(day);
		this.#known = this.#options.selection?.start;
	}

	keydown(event: KeyboardEvent) {
		const button = event.target;
		if (
			!(button instanceof HTMLElement) ||
			!button.matches(daySelector) ||
			event.defaultPrevented ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			isComposing(event)
		) {
			return;
		}
		const day = button.dataset.day;
		if (!day) return;
		// The arrows follow the grid as laid out: in right-to-left text the next day is on the left.
		const rtl = button.matches(':dir(rtl)');
		// The focus day's place in its week. End counts from the focus day, so a week that starts
		// before 0001-01-01 still ends on its seventh day.
		const intoWeek = (dayOfWeek(day) - this.weekStart + 7) % 7;
		let next: CalendarDay;
		switch (event.key) {
			case 'ArrowRight':
				next = addDays(day, rtl ? -1 : 1);
				break;
			case 'ArrowLeft':
				next = addDays(day, rtl ? 1 : -1);
				break;
			case 'ArrowDown':
				next = addDays(day, 7);
				break;
			case 'ArrowUp':
				next = addDays(day, -7);
				break;
			case 'Home':
				next = addDays(day, -intoWeek);
				break;
			case 'End':
				next = addDays(day, 6 - intoWeek);
				break;
			case 'PageDown':
				next = addMonths(day, event.shiftKey ? 12 : 1);
				break;
			case 'PageUp':
				next = addMonths(day, event.shiftKey ? -12 : -1);
				break;
			default:
				return;
		}
		event.preventDefault();
		this.#moveTo(next);
	}

	#dayOf(event: Event) {
		const target = event.target;
		const button =
			target instanceof Element ? target.closest<HTMLButtonElement>(daySelector) : null;
		return button && !button.disabled ? (button.dataset.day ?? null) : null;
	}

	click(event: MouseEvent) {
		const day = this.#dayOf(event);
		if (day) this.#pick(day);
	}

	/** Previews to an enabled day under a mouse or pen; a part outside the grids clears it. */
	pointerover(event: PointerEvent) {
		if (!this.#options.range || event.pointerType === 'touch') return;
		const day = this.#dayOf(event);
		if (day) this.#previewEnd = day;
		else if (!(event.target instanceof Element && event.target.closest('[role="grid"]'))) {
			this.#previewEnd = null;
		}
	}

	pointerleave() {
		this.#previewEnd = null;
	}

	/**
	 * Keeps the root: the focus move after a key looks for the day's button in it, and a start
	 * changed from outside resets the focus day only while focus is outside it.
	 */
	attach = (node: HTMLElement) => {
		this.#root = node;
		return () => {
			if (this.#root === node) this.#root = null;
		};
	};
}
