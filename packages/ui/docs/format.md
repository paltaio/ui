# Format

Functions that format relative times, times, counts, costs, file sizes and durations with `Intl`, and `Time`, which renders a time as a `<time>` element. Every function takes the locale and returns a string; components pass the `Config` locale.

```js
import {
	Time,
	formatRelativeTime,
	formatTime,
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

| Distance          | Reads (`en`)                              |
| ----------------- | ----------------------------------------- |
| under 45 seconds  | "now"                                     |
| under 45 minutes  | whole minutes: "2m ago", "in 5m"          |
| under 22 hours    | whole hours: "3h ago"                     |
| under `threshold` | whole 24-hour days: "yesterday", "3d ago" |
| from `threshold`  | the date: "Oct 11", "Oct 11, 2025"        |

The date carries the year when it is not the year of `now` in the same time zone.

| Option      | Type                            | Default    | Notes                                               |
| ----------- | ------------------------------- | ---------- | --------------------------------------------------- |
| `style`     | `'narrow' \| 'short' \| 'long'` | `'narrow'` | The unit names of `Intl.RelativeTimeFormat`         |
| `threshold` | `number`                        | 7 days     | Milliseconds from `now` at which the text is a date |
| `timeZone`  | `string`                        |            | The time zone of the date                           |

## The current time

The app sets `now` on a `Config`, and every relative `Time` inside it reads against that value and changes when it does. Nested `Config`s inherit it. `Calendar`, `RangeCalendar` and the date pickers take today from the same `now`, and `DateRangePicker` checks a custom range with no end day against it; with no `Config` setting `now`, or with a `now` whose day in the browser's time zone (UTC on the server) is not in the years 0001 to 9999, they read the clock.

A clock that starts at the server's time, so hydration matches the server's render, and moves every 15 seconds while anything reads it:

```ts
// clock.svelte.ts
import { createSubscriber } from 'svelte/reactivity';

export class Clock {
	#now: number;
	#subscribe: () => void;

	constructor(start: number) {
		this.#now = start;
		this.#subscribe = createSubscriber((update) => {
			const interval = setInterval(() => {
				this.#now = Date.now();
				update();
			}, 15_000);
			return () => clearInterval(interval);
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

## Time

A `<time>` with `datetime` set to the ISO string of `value` and `dir="auto"`.

| Prop          | Type                            | Default         | Notes                                                      |
| ------------- | ------------------------------- | --------------- | ---------------------------------------------------------- |
| `value`       | `Date \| number`                |                 | Required                                                   |
| `relative`    | `boolean`                       | `false`         | Reads against the `now` of `Config`                        |
| `format`      | `Intl.DateTimeFormatOptions`    | hour and minute | An absolute time's format                                  |
| `unitDisplay` | `'narrow' \| 'short' \| 'long'` | `'narrow'`      | A relative time's unit names                               |
| `threshold`   | `number`                        | 7 days          | Milliseconds from `now` at which a relative time is a date |
| `timeZone`    | `string`                        |                 | The time zone of the text and title                        |
| `class`       | `ClassValue`                    |                 |                                                            |
| `ref`         | element                         |                 | Bindable                                                   |

Other attributes go to the `<time>`.

A relative time has the full date and time as its `title`. Without a `now` in its `Config` it reads against the time it rendered, never changes, and warns in development.

The text is not a live region: a time that changes is not announced.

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

## Figures

The functions return text, and `Time` sets no `font-variant-numeric`, so a single value takes the font's proportional figures. Give a column of numbers that should line up `font-variant-numeric: tabular-nums`.
