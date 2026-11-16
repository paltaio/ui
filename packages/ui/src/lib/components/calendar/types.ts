import type { ClassValue, HTMLAttributes } from 'svelte/elements';
import type { CalendarDay } from '../../dates/days.js';

export type { CalendarDay };

/** A range of days. `end` is `null` until the end is picked; a pick gives `start <= end`. */
export interface DayRange {
	start: CalendarDay;
	end: CalendarDay | null;
}

/** The props `Calendar` and `RangeCalendar` share. */
export interface CalendarBaseProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	'class' | 'children'
> {
	/** The first day that can be picked, on or before `max`. */
	min?: CalendarDay;
	/** The last day that can be picked, on or after `min`. */
	max?: CalendarDay;
	/**
	 * Marks the focus day with `autofocus`, for the popover or dialog the calendar is in; a disabled
	 * focus day takes no focus.
	 */
	autofocus?: boolean;
	class?: ClassValue;
	ref?: HTMLDivElement | null;
}
