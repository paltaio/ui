# Meter

`Meter` is a thin bar that shows a measurement in a known range, such as usage against a limit. `Progress` shows how far a task has got, or that it is running with no known end.

```js
import { Meter, Progress } from '@paltaio/ui';
```

```svelte
<span id="ctx-label">Context</span>
<Meter
	aria-labelledby="ctx-label"
	value={ctx.tokens}
	max={ctx.ceiling}
	valueText="38,400 of 160,000 tokens"
	tone={ctx.tokens >= ctx.ceiling * 0.9 ? 'warning' : 'neutral'}
/>
<span>38,400 of 160,000 tokens</span>

<Meter label="Weekly limit" value={62} />

<Progress label="Exporting logs" value={job.done} max={job.total} valueText="3 of 5 steps" />
<Progress label="Starting the build" />
```

## Meter

| Prop              | Type                                 | Default     | Notes                                         |
| ----------------- | ------------------------------------ | ----------- | --------------------------------------------- |
| `value`           | `number`                             |             | Required. Clamped to `min` and `max`          |
| `min`             | `number`                             | `0`         |                                               |
| `max`             | `number`                             | `100`       |                                               |
| `label`           | `string`                             |             | The accessible name, when no label is visible |
| `aria-labelledby` | `string`                             |             | The id of the visible label                   |
| `valueText`       | `string`                             | the percent | What screen readers read as the value         |
| `tone`            | `'neutral' \| 'warning' \| 'danger'` | `'neutral'` | The fill color                                |
| `smooth`          | `boolean`                            | `false`     | See Motion                                    |
| `ref`             | element                              |             | Bindable                                      |

## Progress

| Prop              | Type      | Default     | Notes                                         |
| ----------------- | --------- | ----------- | --------------------------------------------- |
| `value`           | `number`  |             | Unset, the bar sweeps. Clamped to 0 and `max` |
| `max`             | `number`  | `100`       |                                               |
| `label`           | `string`  |             | As on `Meter`                                 |
| `aria-labelledby` | `string`  |             | As on `Meter`                                 |
| `valueText`       | `string`  | the percent | Ignored while the bar sweeps                  |
| `smooth`          | `boolean` | `false`     | See Motion                                    |
| `ref`             | element   |             | Bindable                                      |

## Usage

Each bar needs exactly one of `label` and `aria-labelledby`. Put a visible label before the bar in the DOM, so screen readers that skip the bar's name still read it.

The default value text is the whole percent in the `Config` locale. Pass `valueText` whenever the numbers mean more than a percent ("38,400 of 160,000 tokens", "$412 of $500"), and show the same text beside the bar: the track is faint, so the visible text is how most readers judge the value.

The app picks the tone from its own thresholds. Color does not carry the state on its own: say it in the visible text and in `valueText` ("$412 of $500, near the limit", "Limit reached").

Neither bar takes focus or announces changes. Announce what matters, such as a finished upload or a reached limit, through a status region of the app.

The bar fills its container's inline size. Set `--palta-meter-thickness` on the bar or a container to change its thickness from 4px. A value above 0 always shows at least a dot.

## Motion

A new value moves the fill there in a short glide; a bar shows its first value at once.

Set `smooth` on a bar whose value streams, such as a token count or an upload that updates several times a second. The fill then keeps an even pace through the updates and comes to rest when they stop. It trails the value by about a third of a second, so the text beside the bar changes slightly ahead of the fill. A smooth bar also grows from empty when it first shows, and when a `Progress` gets its first value after sweeping. Leave it off where bars should show their values on page load, such as a list of finished jobs.

Under reduced motion every bar shows its value at once, `smooth` or not, and an indeterminate bar rests in the middle.

Styling hooks: `data-slot="meter"` with `data-tone`, `data-slot="progress"` with `data-state` (`indeterminate`, `loading`, `complete`), `data-empty` on both while the value is at its minimum, `data-smooth` on a smooth bar, and `data-slot="meter-fill"` and `"progress-fill"` on the fills.
