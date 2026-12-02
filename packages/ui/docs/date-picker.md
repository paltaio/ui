# DatePicker

`DatePicker` opens a panel from a button to pick one day from a calendar, or one of the app's presets. `DateRangePicker` opens a panel from a button to pick one of the app's presets or a range of days with a start and end time, applied with Apply. The range shows while Custom is pressed, and always when there are no presets. A preset keeps its key in the value, and the app resolves it.

```js
import {
	addDays,
	DatePicker,
	DateRangePicker,
	endOfDay,
	Field,
	getConfig,
	today
} from '@paltaio/ui';
```

## Examples

An expiry in a `Field`, with presets and the days from tomorrow to 3650 days out. Spread the Field's `props` onto the picker, so the label names it and the description and error are read with it. Turn a picked day into the end of that day in the browser's zone with `endOfDay`, and a preset key with app code, here `expiryOf`:

```svelte
<script>
	const config = getConfig();
	let value = $state({ preset: '30' });
	const expires = $derived('day' in value ? endOfDay(value.day) : expiryOf(value.preset));
</script>

<Field label="Expires" description="A picked day expires at the end of that day.">
	{#snippet child({ props })}
		<DatePicker
			{...props}
			bind:value
			presets={[
				{ key: '30', label: '30 days' },
				{ key: '90', label: '90 days' },
				{ key: 'never', label: 'Never' }
			]}
			min={addDays(today(config.now), 1)}
			max={addDays(today(config.now), 3650)}
		/>
	{/snippet}
</Field>
```

A range in a filter bar, named by `aria-label`, with no day after today. A preset key may be the empty string:

```svelte
<DateRangePicker
	bind:value={range}
	presets={[
		{ key: '', label: 'Any time' },
		{ key: '24h', label: 'Last 24 hours' },
		{ key: '7d', label: 'Last 7 days' }
	]}
	max={today(config.now)}
	aria-label="Time range"
/>
```

Times in whole UTC hours, so a zone with a `:30` or `:45` offset shows `:30` or `:45` times:

```svelte
<DateRangePicker bind:value={range} {presets} step="hour" aria-label="Period" />
```

The value in the URL: write the preset, or the start and end as ISO strings, and read them back with `Date.parse`, with `null` for a start or end that is absent or does not parse:

```js
function toQuery(value) {
	if ('preset' in value) return new URLSearchParams({ preset: value.preset });
	const query = new URLSearchParams();
	if (value.start !== null) query.set('since', new Date(value.start).toISOString());
	if (value.end !== null) query.set('until', new Date(value.end).toISOString());
	return query;
}

function fromQuery(query) {
	if (query.has('preset')) return { preset: query.get('preset') };
	const time = (name) => {
		const t = query.has(name) ? Date.parse(query.get(name)) : NaN;
		return Number.isNaN(t) ? null : t;
	};
	return { start: time('since'), end: time('until') };
}
```

## Values

```ts
interface DatePreset {
	key: string;
	label: string;
}

type DatePickerValue = { preset: string } | { day: CalendarDay };

type DateRangePickerValue = { preset: string } | { start: number | null; end: number | null };

type DateRangeStep = 'minute' | 'hour';
```

A range holds two instants in epoch milliseconds. `end` is exclusive: the end of the minute, or hour, the To field names, so 09:00 to 17:30 ends at 17:31. `end: null` is a range open to now. `start: null` is a start that is missing, as from a URL; the panel never produces one.

A value from outside is read with these rules, and never written back:

- A day that is not a real day as `YYYY-MM-DD`, or a key no preset has, shows the placeholder.
- A `start` that is not a finite number or whose day in the browser's zone is outside the years 0001 to 9999 reads as `null`, and so does an `end` whose millisecond before fails that check.
- A range whose `end` is at or before its `start`, both read as instants, shows the placeholder, and the custom section opens with no days.
- A range with no end whose start is after now shows as given, "{start} - now"; the panel does not apply one.

In development a `day` other than `undefined` or `null` that is not a real day, a `start` or `end` other than `null` that does not read as an instant, and an `end` at or before its `start` when both read as instants each log a warning.

## DatePicker

| Prop            | Type                               | Default         | Notes                                                                              |
| --------------- | ---------------------------------- | --------------- | ---------------------------------------------------------------------------------- |
| `value`         | `DatePickerValue`                  |                 | Bindable. `undefined` shows the placeholder                                        |
| `onValueChange` | `(value: DatePickerValue) => void` |                 | Called when the user picks another preset or day                                   |
| `presets`       | `DatePreset[]`                     | `[]`            | With the calendar, in order                                                        |
| `min`           | `CalendarDay`                      |                 | The first day that can be picked                                                   |
| `max`           | `CalendarDay`                      |                 | The last day that can be picked                                                    |
| `placeholder`   | `string`                           | `'Pick a date'` | Shown while the trigger shows no value, from the `pickDate` message                |
| `size`          | `'sm' \| 'md'`                     | `'md'`          | 28px and 32px tall                                                                 |
| `disabled`      | `boolean`                          | `false`         | The trigger is disabled and never opens                                            |
| `open`          | `boolean`                          | `false`         | Bindable                                                                           |
| `onOpenChange`  | `(open: boolean) => void`          |                 | Called each time the panel opens or closes, except when `open` is set from outside |
| `required`      | `boolean`                          | `false`         | Sets `aria-required="true"` on the trigger                                         |
| `class`         | `ClassValue`                       |                 | Goes to the trigger                                                                |
| `ref`           | `HTMLElement \| null`              |                 | Bindable. The trigger                                                              |

`id`, `aria-labelledby`, `aria-describedby`, `aria-invalid` and `aria-label` go to the trigger. Picking a preset or a day sets the value, calls `onValueChange` and closes the panel. Pressing the pressed preset, or the picked day, closes it with no change. `onValueChange` is not called when `value` changes from outside.

## DateRangePicker

| Prop            | Type                                    | Default          | Notes                                                                |
| --------------- | --------------------------------------- | ---------------- | -------------------------------------------------------------------- |
| `value`         | `DateRangePickerValue`                  |                  | Bindable. `undefined` shows the placeholder                          |
| `onValueChange` | `(value: DateRangePickerValue) => void` |                  | Called when the user picks another preset or applies a range         |
| `presets`       | `DatePreset[]`                          | `[]`             | In order, with Custom after them                                     |
| `step`          | `DateRangeStep`                         | `'minute'`       | Times in minutes, or in whole UTC hours                              |
| `min`           | `CalendarDay`                           |                  | The first day that can be picked                                     |
| `max`           | `CalendarDay`                           |                  | The last day that can be picked                                      |
| `placeholder`   | `string`                                | `'Pick a range'` | Shown while the trigger shows no value, from the `pickRange` message |

`size`, `disabled`, `open`, `onOpenChange`, `required`, `class`, `ref` and the trigger's attributes are as on `DatePicker`.

A preset sets the value, calls `onValueChange` and closes the panel; the current preset closes it with no change. Custom (the `rangeCustom` message, "Custom") shows the custom section: the calendar, a From and a To field, and Apply (the `apply` message, "Apply"). Its edits are a draft until Apply, and closing the panel in any way drops them once the panel has closed. Opening the panel again while it is still closing brings it back as it was, draft included. Without presets there is no Custom button and the custom section always shows. The panel opens on the custom section when the value is a range, except below the `compact` breakpoint with presets, where it opens on their list with Custom checked. A range with a start fills the custom section with the range's days and times, and a range with no start leaves it with no days picked.

- From waits for a start day and To for an end day. A start day with no end day applies a range open to now; a From after now is then an error, the `rangeStartAfterNow` message ("Starts after now"). Now is `Config` `now` when its day in the browser's time zone (UTC on the server) is in the years 0001 to 9999, and otherwise the clock, read each time the check runs.
- From starts at the minute its day starts (00:00 on most days) and To at the day's last minute (23:59 on most days); in hour steps, at the first and last instant of the day at which a UTC hour starts. A field at its default follows its day. One the user changed, or one the panel opened with from the value, keeps its time when its day changes; in hour steps it goes back to its default when the new day has no step at that time.
- In hour steps, a start that is not one of its day's steps leaves From at its default, and an end whose last hour starts before the start's day ends on that day with To at its default.
- In minute steps a time that a clock change repeats shows a choice under the field, labelled with the `utcOffset` message ("UTC offset"): the earlier one checked, the later one on a To at its default, and the value's own on a field the panel opened with from the value until that field's day or time changes. A time it skips, and a field without a full time, are errors.
- In hour steps the list holds one item per UTC hour that starts in the day: 24 on most days, 23 or 25 when the clocks move one hour. Two that read the same show their UTC offset, such as "1:00 AM GMT-4" and "1:00 AM GMT-5".
- Apply is disabled while there is no start day, a field has an error, the range ends at or before its start, or a range with no end day starts after now.

## Trigger

The trigger is a `<button role="combobox" aria-haspopup="dialog">` with the look of a `Select.Trigger`. Below the `compact` breakpoint, with presets, it has `aria-haspopup="listbox"`, and `dialog` while its open panel shows the range or the calendar after Custom. While the list shows, focus stays on the trigger and `aria-activedescendant` names the highlighted option. It shows a calendar icon, the value or the placeholder, and the chevron. It fills the width of its container. In a filter bar, give it a width through its container or `class`. Under `aria-invalid="true"` it has the danger edge and the danger focus ring.

It shows a preset's label; a day as a medium date ("Dec 10, 2026"); a range as one range of month, day and time ("Nov 3, 9:00 AM - Nov 6, 5:30 PM"; the dash and spaces between the ends are the locale's, from `Intl.DateTimeFormat`'s `formatRange`), with the year when either end falls in a year other than today's; "Nov 3, 9:00 AM - now" for a range open to now, from the `rangeFromNow` message ("{start} - now"); "Until Nov 6, 5:30 PM" for one with no start, from the `rangeUntil` message ("Until {end}"); and the placeholder for a range with neither. The end shown is the minute, or UTC hour, that holds the millisecond before `end`; when that step is not after `start`, the trigger shows the start alone. Code that compares the trigger's text formats the same range with `formatRange`.

## Time zone

Days and times are in the browser's zone, which the custom section names under From and To with the `timesIn` message ("Times in {zone}"), such as "Times in America/New_York". In minute steps, From and To are `TimeField`s, which show 12 or 24 hours, digits and day period names by the `Config` `locale`. On the server, text is in `UTC`.

## Focus and keyboard

| Key            | Where                         | Does                                                                              |
| -------------- | ----------------------------- | --------------------------------------------------------------------------------- |
| Enter, Space   | Trigger                       | Opens or closes the panel                                                         |
| Down Arrow     | Closed trigger                | Opens the panel, also with Alt or Shift                                           |
| Tab, Shift+Tab | Panel                         | Moves through the presets, the calendar, the times and Apply                      |
| Calendar keys  | Calendar                      | As in `Calendar`                                                                  |
| Enter, Space   | Preset, a day in `DatePicker` | Picks it and closes the panel; the current preset or day closes it with no change |
| Enter, Space   | Apply                         | Applies the range and closes the panel                                            |
| Escape         | Panel                         | Closes the panel and returns focus to the trigger                                 |
| List keys      | Trigger, preset list showing  | Up and Down Arrow, Home, End and typing move; Enter and Space choose              |

On the trigger, also while the preset list shows, Enter and Space act on a fresh press, not on the repeats of a held key.

When the panel opens below the `compact` breakpoint with presets, focus stays on the trigger. Otherwise it goes to the pressed preset; in `DatePicker` with no pressed preset, or in `DateRangePicker` with a range value or no presets, to the calendar's focused day; otherwise to the first preset. Opened by a press of a mouse, pen or finger, the element that takes focus in the panel shows no focus ring, nor does the day Custom focuses when it is chosen from the list by a press; opened or switched to Custom by keys, it shows one. A press anywhere on the trigger focuses the trigger. A preset, a day in `DatePicker`, and Apply close the panel and return focus to the trigger; a day in `DateRangePicker` keeps it open. A press outside closes it and leaves focus where the press puts it, and Tab past the panel closes it and moves on from the trigger. Inside a `Dialog`, the panel renders into the dialog and Escape closes the panel only. Opened again while it is still closing, a `DateRangePicker` panel focuses the same preset as before, or the calendar's focused day, or, showing the list, leaves focus on the trigger.

Below the `compact` breakpoint, with presets, the panel opens on their list, the value's option checked (Custom for a range or a day): choosing a preset picks it and closes the panel, the checked one closes it with no change, and Custom turns the same panel into the range, filled from the value, or the calendar, with focus on its day. Escape or Tab with the list showing closes the panel.

## Layout

On a viewport at least as wide as the `compact` breakpoint, the presets are a column at the start of the calendar, with a rule between them. Below it, with presets, the panel opens as their list, named by the `presets` message, with Custom as its last option; the options sit 4px inside the panel. A range shows two months side by side from the `sidebar` breakpoint, and one month, centered, below it; `DatePicker` shows one month. The range panel's width depends on the layout and on whether the custom section shows, never on what opens inside it: below the `compact` breakpoint the preset list is as wide as its options or the trigger, whichever is wider, and the custom section 336px or as wide as the trigger, whichever is wider, each within the available width; from `compact` up, without the custom section the panel is the presets column alone, and with it the part with the calendar and the times comes after the presets column when there are presets and is 336px wide below `sidebar` and as wide as the two months from it.

Below the `compact` breakpoint, To sits under From, each as wide as the panel's content; from it they sit side by side. A field's error wraps inside its column. In `DateRangePicker`, Apply sits in a footer across the bottom of the panel.

The panel is as wide as its content and stays 8px inside the viewport, on the side of the trigger with room for all of it; when neither side has room, it takes the side with more room and covers as much of the trigger as it needs, and it scrolls inside only past the viewport's height less 16px. When Custom shows the range, or the calendar from the list, the panel grows to it over `--palta-duration-panel`; other changes of its content resize it with them. Either way it is placed again the same way.

## Styling hooks

- Trigger: `data-slot="date-picker-trigger"` or `"date-range-picker-trigger"`, `data-size`, `data-state`, `data-placeholder` while the placeholder shows, and `data-disabled`. The text has `data-slot="date-picker-value"`.
- Panel: `class="palta-date-picker-content"` with `data-layout="compact"` or `"wide"`, and, in `DateRangePicker`, `data-months="1"` or `"2"`, holding one `data-slot="date-picker-body"`, which holds `data-slot="date-picker-side"`, `data-slot="date-picker-main"` and, in `DateRangePicker`, `data-slot="date-range-picker-footer"`. The side holds the presets and is there only with presets, from the `compact` breakpoint up. In `DatePicker` the main part holds the calendar. In `DateRangePicker` the main part and the footer show with the custom section: the main part holds the calendar, the times `data-slot="date-range-picker-times"`, each `data-slot="date-range-picker-time"` with, in minute steps, the UTC offset row `data-slot="date-range-picker-offsets"` and its `data-state`, and the zone note `data-slot="date-range-picker-zone"`; the footer holds Apply. In forced colors the panel has a 1px `CanvasText` edge inside its box.
- Presets: `data-slot="date-picker-presets"`, buttons with the pressed look of a `Toggle`; below the `compact` breakpoint, the list `data-slot="date-picker-list"` in a panel with `role="listbox"` and `data-list`, its options with the classes of a `Select`'s options and `data-highlighted`.
