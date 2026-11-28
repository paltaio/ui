# TimeField

`TimeField` is a field for a time of day, typed or stepped one segment at a time: the hour, the minute and, on a 12-hour clock, the day period. The hour cycle, the digits, the day period names and the order of the segments follow the `Config` `locale`.

```js
import { Field, TimeField } from '@paltaio/ui';
```

## Examples

In a `Field`, the field gets a label, a description and an error:

```svelte
<script>
	let time = $state('');
</script>

<Field label="Starts at">
	{#snippet child({ props })}
		<TimeField {...props} bind:value={time} />
	{/snippet}
</Field>
```

On its own, set `aria-label`. A 24-hour clock in any locale:

```svelte
<TimeField aria-label="Departure" bind:value={departure} hourCycle={24} />
```

The value is a string `HH:mm` from `00:00` to `23:59`, on every clock, or `''` while any segment is empty:

```js
if (time) {
	const [hours, minutes] = time.split(':').map(Number);
}
```

| Prop            | Type                      | Default | Notes                                                                                                                                                                                                             |
| --------------- | ------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`         | `string`                  | `''`    | Bindable. `HH:mm` or `''`. A value you set fills every segment, and `''` empties them; any other string empties them and logs a warning in development. Setting the value the field last produced changes nothing |
| `onValueChange` | `(value: string) => void` |         | Called when an edit by the user changes the value, and not when your code sets `value`                                                                                                                            |
| `hourCycle`     | `12 \| 24`                |         | A 12-hour clock with a day period, or 24 hours, in place of the locale's                                                                                                                                          |
| `size`          | `'sm' \| 'md'`            | `'md'`  | The heights of the `Input` sizes                                                                                                                                                                                  |
| `disabled`      | `boolean`                 | `false` | Takes the segments out of the tab order and stops input                                                                                                                                                           |
| `required`      | `boolean`                 | `false` | Sets `aria-required` on each segment                                                                                                                                                                              |
| `class`         | `ClassValue`              |         | Goes to the box                                                                                                                                                                                                   |
| `ref`           | `HTMLDivElement`          |         | Bindable. The box                                                                                                                                                                                                 |

Other attributes, such as `id`, `aria-label`, `aria-labelledby` and `aria-describedby`, go to the group that holds the segments. `aria-invalid` marks the box and every segment. A `Field` sets all of them but `aria-label`.

## Editing

A partial time stays on screen while focus moves and after it leaves, and the value stays `''` until every segment is set. Clearing any segment makes the value `''` again, and the other segments keep what they show. When you hold the value as `value={time} onValueChange={(v) => (time = v)}`, the `''` that comes back leaves the partial time as it is. Setting `''` yourself does the same; to empty a partial time, remount the field, for example in a `{#key}` block.

Typing into a segment replaces what it shows. Focus moves on by itself once the hour or the minute can take no more digits: on a 12-hour clock `1` waits for a second digit and `2` to `9` move on, and on the minute `0` to `5` wait. `:`, `.` or a space after a digit moves on too. On a 12-hour clock with the day period after the minute, as in `en`, `9:30a`, `0930a` and `930a` all give `09:30`. The field takes ASCII digits, fullwidth digits and the locale's digits.

The day period takes the start of its name in the locale, or `a` and `p` where they start neither name. Where both names start the same, such as 오전 and 오후 in Korean, the shared start picks the morning name and focus stays, and the letter after it picks one name.

A paste of a whole time, such as `14:05`, `9.30` or `2:15 pm`, sets every segment. Other text does nothing.

| Key                     | Does                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Left Arrow, Right Arrow | The segment on that side on screen                                                                                                              |
| Up Arrow, Down Arrow    | One more or one less, going round: the hour inside its day period, the minute without changing the hour. The day period toggles                 |
| Page Up, Page Down      | The hour by 2, the minute to the next multiple of 15. The day period toggles                                                                    |
| Home, End               | The first and last value, inside the day period: 12 and 11 for an hour that runs 12, 1 to 11; 00 and 11 for one that runs 0 to 11               |
| Backspace, Delete       | Removes the last digit of the number, so `09` empties the hour, or empties the day period. Backspace on an empty segment goes to the one before |
| Tab, Shift+Tab          | The next or previous segment, then out of the field                                                                                             |

Up, Down, Page Up or Page Down on an empty segment fills it without stepping: the hour with its first value (12, or 00 on a clock that runs 0 to 11 and on 24 hours), the minute with 00, the day period with the morning name.

In a server render the segments are empty; they show their text once the page hydrates, and the box keeps its size.

## Accessibility

The field is a group named by the `Field` label, described by the time it holds, then the `Field` description and error. Each segment is a spin button with its own tab stop, named by its part and the label, such as "Hour Starts at", with its range and value and "Empty" while it is empty. The first segment, and every segment while the field is invalid, is described by the `Field` description and error. The names come from the `timeHour`, `timeMinute`, `timeDayPeriod` and `timeEmpty` messages of `Config`.

Hour and minute read left to right in every direction; in a right-to-left page the day period sits on their left when the locale puts it after them.

In forced colors an invalid field draws a second `CanvasText` line inside its edge, which the focus ring replaces while it has focus, and a disabled field's edge is `GrayText`.

## Styling hooks

- `data-slot="time-field"` on the box, with `data-size`, `data-invalid` and `data-disabled`. The box is an `Input` box as wide as its segments, and draws the focus ring while a segment has focus.
- `data-slot="time-field-group"` on the group, `"time-field-time"` on the span that holds the hour and the minute, `"time-field-literal"` on each separator, and `"time-field-segment"` on each segment, with `data-segment` set to `hour`, `minute` or `dayPeriod`, and `data-placeholder` while it is empty.
- The focused segment has `--palta-color-state-selected` fill. An empty hour or minute shows a bar across its room, and an empty day period the morning name, in `--palta-color-content-tertiary`; the text of an empty hour or minute stays `--`.
