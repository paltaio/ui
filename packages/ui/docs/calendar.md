# Calendar

`Calendar` picks one day from a month grid, and `RangeCalendar` picks a range of days, shown one or two months at a time. Days are `YYYY-MM-DD` strings.

```js
import { addDays, Calendar, getConfig, RangeCalendar, today } from '@paltaio/ui';
```

## Examples

One day, with `bind:value`:

```svelte
<script>
	let day = $state();
</script>

<Calendar bind:value={day} aria-label="Delivery day" />
```

Limits from today, here the next 30 days. Days before `min` and after `max` are disabled:

```svelte
<script>
	const config = getConfig();
	let day = $state();
</script>

<Calendar
	bind:value={day}
	min={addDays(today(config.now), 1)}
	max={addDays(today(config.now), 30)}
	aria-label="Start day"
/>
```

A range. The first press sets the start, the second the other end:

```svelte
<script>
	let stay = $state();
</script>

<RangeCalendar bind:value={stay} aria-label="Stay" />
<p>{stay ? `${stay.start} to ${stay.end ?? 'open'}` : 'No days yet'}</p>
```

Two months side by side, which wrap to a column where their container is narrower than both:

```svelte
<RangeCalendar bind:value={stay} months={2} aria-label="Stay" />
```

## Values

```ts
type CalendarDay = string; // 'YYYY-MM-DD', years 0001 to 9999

interface DayRange {
	start: CalendarDay;
	end: CalendarDay | null;
}
```

A day holds no time and no zone and compares as a string. `end` is `null` while the range has a start and no end. A pick gives `start <= end`. `RangeCalendar` shows a `value` whose `end` comes before its `start` as the range with the two days swapped, and the next press starts a new range. A `min`, `max` or `Calendar` `value` that is not a real day as `YYYY-MM-DD` is ignored. A `RangeCalendar` `value` whose `start` is not one is no range, and one whose `end` is not one has no end. In development each such invalid day logs a warning unless it is `undefined` or `null`, and so does a `min` after `max` when both are days. With `min` after `max` every day is disabled and none is in the tab order.

The package also exports these functions:

| Function                   | Returns                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `today(now?, timeZone?)`   | The day `now` (epoch milliseconds) falls on in `timeZone`, or the clock's day when `now` is omitted or its day is not in the years 0001 to 9999 |
| `addDays(day, days)`       | The day `days` (a whole number) after `day`, or before it when negative, within 0001-01-01 and 9999-12-31                                       |
| `endOfDay(day, timeZone?)` | The last millisecond of the day in `timeZone`, as epoch milliseconds                                                                            |

`timeZone` takes an IANA zone name and defaults to the browser's zone, or `UTC` on the server. `endOfDay('2026-11-20', 'America/New_York')` is `Date.parse('2026-11-21T04:59:59.999Z')`.

## Calendar

Renders a `<div>`.

| Prop            | Type                           | Default        | Notes                                                                                                  |
| --------------- | ------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------ |
| `value`         | `CalendarDay`                  |                | Bindable. The picked day, or `undefined` while none is                                                 |
| `onValueChange` | `(value: CalendarDay) => void` |                | Called when the user picks another day                                                                 |
| `min`           | `CalendarDay`                  | `'0001-01-01'` | The first day that can be picked, on or before `max`                                                   |
| `max`           | `CalendarDay`                  | `'9999-12-31'` | The last day that can be picked, on or after `min`                                                     |
| `autofocus`     | `boolean`                      | `false`        | Marks the focus day with `autofocus`, for a popover or dialog around it; a disabled one takes no focus |
| `class`         | `ClassValue`                   |                |                                                                                                        |
| `ref`           | `HTMLDivElement`               |                | Bindable                                                                                               |

`onValueChange` is not called when `value` changes from outside, or when the user picks the day that is already picked. With `aria-label` or `aria-labelledby` the root has `role="group"`. Other attributes, except `role`, `data-slot`, `data-months` and `data-turn`, go to the root.

## RangeCalendar

Renders a `<div>`.

| Prop            | Type                        | Default        | Notes                                                                                                  |
| --------------- | --------------------------- | -------------- | ------------------------------------------------------------------------------------------------------ |
| `value`         | `DayRange`                  |                | Bindable. The picked range, or `undefined` while none is                                               |
| `onValueChange` | `(value: DayRange) => void` |                | Called on each pick by the user                                                                        |
| `months`        | `1 \| 2`                    | `1`            | Months side by side                                                                                    |
| `min`           | `CalendarDay`               | `'0001-01-01'` | The first day that can be picked, on or before `max`                                                   |
| `max`           | `CalendarDay`               | `'9999-12-31'` | The last day that can be picked, on or after `min`                                                     |
| `autofocus`     | `boolean`                   | `false`        | Marks the focus day with `autofocus`, for a popover or dialog around it; a disabled one takes no focus |
| `class`         | `ClassValue`                |                |                                                                                                        |
| `ref`           | `HTMLDivElement`            |                | Bindable                                                                                               |

`onValueChange` is not called when `value` changes from outside. With `aria-label` or `aria-labelledby` the root has `role="group"`. Other attributes, except `role`, `data-slot`, `data-months` and `data-turn`, go to the root.

With no range or a complete one, a press starts a new range with that day as its start and no end. With a start and no end, a press sets the end, and the two days are sorted; a press on the start makes a one-day range. While the range has no end, the days from the start to the last enabled day under a mouse or pen show as a preview while the pointer is over the grids, and the pointer leaving the grids clears it. An arrow, Home, End or Page key previews to the day it moves to. A pick, or a start changed from outside while focus is outside the calendar, clears the preview until the pointer moves onto an enabled day or one of those keys is pressed.

## Keyboard

| Key                            | Does                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------- |
| Right Arrow, Left Arrow        | Moves to the next and previous day, swapped in right-to-left text                     |
| Down Arrow, Up Arrow           | Moves to the same weekday in the next and previous week                               |
| Home, End                      | Moves to the first and last day of the week, from the locale's first day of the week  |
| Page Down, Page Up             | Moves to the same day number in the next and previous month, or that month's last day |
| Shift+Page Down, Shift+Page Up | Moves to the same day number twelve months on and back, or that month's last day      |
| Enter, Space                   | Picks the focused day                                                                 |

One day button is in the tab order, none with `min` after `max`. It starts on the picked day, or the range's start, else today, within the limits, and moves with the keys and with a click on a day. When the picked day, or the range's start, changes from outside while focus is outside the calendar, the tab stop moves to it, or to today when there is none, within the limits, and the months move to show it. A key that moves past `min` or `max` stops at it, and a move to a day outside the visible months moves them by the fewest months that show it. Keys with Alt, Control or Meta, and keys during an input method composition, are left to the page.

The previous and next month buttons move the months and the tab stop day by one month, within the limits. The previous button has `aria-disabled="true"` while the first month shown is the month of `min` or earlier, and the next button while the last month shown is the month of `max` or later. Such a button leaves the tab order and does nothing, and keeps focus when it has it.

## Behavior

- The grid is always Gregorian, with the month names, weekday names and digits of `Intl` in the `Config` locale. The week starts on the locale's first day: from `Intl.Locale` week info (`getWeekInfo()` or `weekInfo`) where the engine has it, else the `fw` keyword of the tag (`en-US-u-fw-mon`), else the region's first day in CLDR 48 `weekData`, which is Monday for a region it does not list.
- Today is the day `Config` `now` falls on, or the clock's when `now` is not set or its day is not in the years 0001 to 9999, in the zone where the calendar renders: `UTC` on the server, the browser's zone in the browser.
- Every month shows six rows of weeks, so the calendar keeps its height from month to month. With one month, the days of the months around it show dim and cannot be picked; with two, those cells are empty.
- A month change fades the old month out toward one side and slides the new one in from the other, and a picked range's band fades in with its ends. Under reduced motion neither animates.
- On a coarse pointer, each day is a `--palta-row-h` square; otherwise a `--palta-control-md` square.
- A value outside `min` and `max` stays the value; in a month the calendar shows, it shows as picked on a disabled day.

## Accessibility

Each month is a `<table role="grid">` named by its title, which announces a change of month. Each day of the month is a `<button>` named with the full date and weekday, or while it is selected (the picked day, a range's start while it has no end, or each day of a range from its start to its end) with the `daySelected` message of `Config` ("{date}, selected"), with `aria-current="date"` on today; the weekday headers are hidden from assistive technology. In a range the grids have `aria-multiselectable="true"` and are described by the `rangePickStart` message ("Pick one end of the range"), or by the `rangePickEnd` message ("Pick the other end of the range") while the range has a start and no end.

## Styling hooks

- Root: `data-slot="calendar"` or `"range-calendar"`, and `data-months`.
- Parts: `data-slot="calendar-month"`, `"calendar-header"`, `"calendar-title"` and `"calendar-grid"`.
- Cells: `data-slot="calendar-cell"`, with `aria-selected="true"` on each selected day, and `data-today`, `data-outside`, `data-disabled`, `data-selected` (the day, and a range's start and end), `data-range-start` and `data-range-end` (the ends of a range that has an end), `data-in-range`, `data-preview`, and `data-preview-start` and `data-preview-end` (the first and last day of the preview).
- Days: `data-slot="calendar-day"` and `data-day` with the day.
- The picked day, and a range's ends, are on `--palta-color-action`; the days between are on `--palta-color-state-selected` with a line along their top and bottom in `--palta-color-border-strong`, and the preview has those lines dashed. The lines run from the middle of the first day to the middle of the last. Today's number has a dot under it. In forced colors the picked day and a range's ends are `Highlight`, also when disabled, the lines of the days between and of the preview are `Highlight`, and other disabled days are `GrayText`. A hovered day that is not picked, a range's end, disabled or focused has a `Highlight` line inside its box.
