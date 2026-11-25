# Format

Functions that format relative times, times, elapsed spans, day labels, counts, costs, file sizes and durations with `Intl`, and `Time`, which renders a time, a span or a day as a `<time>` element. Every function takes the locale and returns a string; components pass the `Config` locale.

```js
import {
	Time,
	formatRelativeTime,
	formatTime,
	formatElapsed,
	formatDay,
	formatCount,
	formatCost,
	formatBytes,
	formatDuration,
	formatDurationLong
} from '@paltaio/ui';
```

```svelte
<Config now={clock.now}>
	<Time value={session.updatedAt} relative />
</Config>

{formatCount(usage.input, locale, { compact: true })} in, {formatCost(turn.cost, 'USD', locale)}
```

A value that is not a finite number, or an invalid date, formats as `''`, and `Time` renders nothing for it.

## Relative times

`formatRelativeTime(value, now, locale, options?)` reads how far `value` is from `now`, both a `Date` or epoch milliseconds:

| Distance                                    | Reads (`en`)                       |
| ------------------------------------------- | ---------------------------------- |
| under 45 seconds                            | "now"                              |
| under 45 minutes                            | whole minutes: "2m ago", "in 5m"   |
| under 48 hours                              | whole hours: "3h ago", "47h ago"   |
| under `threshold`, when it is over 48 hours | whole 24-hour days: "3d ago"       |
| from `threshold`                            | the date: "Oct 11", "Oct 11, 2025" |

The date carries the year when it is not the year of `now` in the same time zone.

| Option      | Type                            | Default    | Notes                                               |
| ----------- | ------------------------------- | ---------- | --------------------------------------------------- |
| `style`     | `'narrow' \| 'short' \| 'long'` | `'narrow'` | The unit names of `Intl.RelativeTimeFormat`         |
| `threshold` | `number`                        | 48 hours   | Milliseconds from `now` at which the text is a date |
| `timeZone`  | `string`                        |            | The time zone of the date                           |

## The current time

The app sets `now` on a `Config`, and every relative `Time`, span with no `end` and day label inside it reads against that value and changes when it does. Nested `Config`s inherit it. `Calendar`, `RangeCalendar` and the date pickers take today from the same `now`, and `DateRangePicker` checks a custom range with no end day against it; with no `Config` setting `now`, or with a `now` whose day in the browser's time zone (UTC on the server) is not in the years 0001 to 9999, they read the clock.

A clock that starts at the server's time, so hydration matches the server's render, and moves every `interval` milliseconds, 15 seconds by default, while anything reads it:

```ts
// clock.svelte.ts
import { createSubscriber } from 'svelte/reactivity';

export class Clock {
	#now: number;
	#subscribe: () => void;

	constructor(start: number, interval = 15_000) {
		this.#now = start;
		this.#subscribe = createSubscriber((update) => {
			const timer = setInterval(() => {
				this.#now = Date.now();
				update();
			}, interval);
			return () => clearInterval(timer);
		});
	}

	get now() {
		this.#subscribe();
		return this.#now;
	}
}
```

```svelte
<!-- +layout.svelte, with `now: Date.now()` from +layout.server.ts -->
<script>
	import { untrack } from 'svelte';
	import { Config } from '@paltaio/ui';
	import { Clock } from './clock.svelte.js';

	let { data, children } = $props();
	const clock = new Clock(untrack(() => data.now));
</script>

<Config now={clock.now}>{@render children()}</Config>
```

A running span that should count every second sits in its own `Config` with a 1 second clock, and the rest of the page keeps the slower one:

```svelte
<script>
	const seconds = new Clock(
		untrack(() => data.now),
		1000
	);
</script>

<Config now={seconds.now}><Time start={job.startedAt} /></Config>
```

## Time

A `<time>` with `dir="auto"`, in tabular figures, that never wraps. It takes one of three shapes:

- A point in time, `value`: absolute, or with `relative` read against `now`. `datetime` is the ISO string of `value`.
- A day label, `value` with `day`: the text of `formatDay` against `now`. `datetime` is the calendar date in the time zone, `2026-11-17`.
- A span, `start` with an optional `end`: the text of `formatElapsed` from `start` to `end`, or to `now` while `end` is not set. `datetime` is a duration string, `PT4M12S`.

| Prop          | Type                            | Default         | Notes                                                      |
| ------------- | ------------------------------- | --------------- | ---------------------------------------------------------- |
| `value`       | `Date \| number`                |                 | A point in time or a day label                             |
| `relative`    | `boolean`                       | `false`         | Reads against the `now` of `Config`                        |
| `format`      | `Intl.DateTimeFormatOptions`    | hour and minute | An absolute time's format                                  |
| `unitDisplay` | `'narrow' \| 'short' \| 'long'` | `'narrow'`      | The unit names of a relative time or a span                |
| `threshold`   | `number`                        | 48 hours        | Milliseconds from `now` at which a relative time is a date |
| `exact`       | `boolean`                       | `true`          | The card with the exact time, on a point in time           |
| `timeZone`    | `string`                        |                 | The time zone of the text, the card and the day            |
| `day`         | `boolean`                       | `false`         | Reads as the calendar day of `value`                       |
| `start`       | `Date \| number`                |                 | The start of a span                                        |
| `end`         | `Date \| number`                |                 | The end of a span; without it the span runs to `now`       |
| `class`       | `ClassValue`                    |                 |                                                            |
| `ref`         | element                         |                 | Bindable, the `<time>`                                     |

Other attributes go to the `<time>`.

```svelte
<Time value={run.startedAt} relative />
<Time value={group.at} day />
<Time start={job.startedAt} end={job.endedAt} />
```

A point in time opens a card with its exact date, time to the second and time zone on hover, keyboard focus or a press: "Nov 17, 2026, 11:33:05 AM GMT-3". The time is a button named by its text; the card is named by the exact time and describes the button while open. Inside a link, a button or another control, pass `exact={false}`; in development a time with its card inside one warns.

A relative time, a span with no `end` or a day label without a `now` in its `Config` reads against the time it rendered, never changes, and warns in development.

The text is not a live region: a time that changes, a running span included, is not announced. A span never takes focus.

When the page renders on a server, pass `timeZone` so the server and the browser print the same time.

## Times

`formatTime(value, locale, options?)` formats with `Intl.DateTimeFormat` and `options`, by default the hour and minute: "2:05 PM". `Message.Time` uses it.

## Counts

`formatCount(value, locale, { compact? })` groups digits in the locale, "38,400". With `compact: true` it shortens with one fraction digit, "38.4K", "1.3M"; the short forms are the locale's own ("38.400" in German, "3.8万" in Japanese).

## Costs

`formatCost(amount, currency, locale)` takes an ISO 4217 currency code. From one minor unit of the currency up, and at 0, an amount has the currency's own fraction digits, "$12.50"; under one minor unit it keeps two significant digits, "$0.0031". The currency shows as its symbol, so a dollar amount reads "US$12,50" in `es-CL`.

## File sizes

`formatBytes(bytes, locale)` counts in 1000s: under 1000 in bytes, "512 bytes", and from 1000 in the smallest unit that keeps the value under 1000 once rounded to one decimal, "1.2 MB".

## Durations

`formatDuration(ms, locale)` has short unit names: tenths of a second under 10 seconds, "0.4 sec", then whole seconds, minutes and seconds, and hours and minutes. `formatDurationLong(ms, locale)` has long names and whole seconds, at least 1: "12 seconds".

`formatElapsed(ms, locale, { style? })` shows two whole units, the largest first, truncated as a stopwatch counts:

| Span           | Units            | `en`, narrow                 |
| -------------- | ---------------- | ---------------------------- |
| under 1 minute | seconds          | "0s", "42s"                  |
| under 1 hour   | minutes, seconds | "4m 12s", "4m 05s", "1m 00s" |
| under 1 day    | hours, minutes   | "1h 03m", "23h 59m"          |
| from 1 day     | days, hours      | "1d 0h", "2d 4h"             |

Both units show when the second is 0. In the `narrow` style, the default, a second unit of minutes or seconds has two digits; `short` and `long` take the same units without padding, "4 min, 12 sec", "4 minutes, 12 seconds". A negative span reads as 0.

## Days

`formatDay(value, now, locale, { timeZone? })` labels the calendar day of `value` against the day of `now`, both counted in `timeZone`: "Today", "Yesterday", "Tomorrow", and any other day its weekday and date, "Tuesday, Nov 17", with the year when it is not the year of `now`, "Saturday, Nov 15, 2025". The first letter is a capital in the locale. `<Time value={t} day />` renders one, and moves from "Today" to "Yesterday" when `now` passes midnight in the zone.

A list in time order, split by day, groups consecutive items by the label text, which is one per day under one `now`, and renders each group's label as its heading:

```svelte
<script>
	const groups = $derived.by(() => {
		const groups = [];
		for (const event of events) {
			const label = formatDay(event.at, now, locale);
			const last = groups.at(-1);
			if (last?.label === label) last.events.push(event);
			else groups.push({ label, at: event.at, events: [event] });
		}
		return groups;
	});
</script>

{#each groups as group (group.label)}
	<h3><Time value={group.at} day /></h3>
	...
{/each}
```

## Figures

`Time` sets tabular figures; turn them off with `font-variant-numeric: normal` on its `class`. The functions return text and set nothing, so a single value takes the font's proportional figures. Give a column of numbers that should line up `font-variant-numeric: tabular-nums`.
