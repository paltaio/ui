# RadioGroup

`RadioGroup` picks one of a few options that fit on screen together, such as an effort level or a backup schedule. Its parts are `RadioGroup.Root`, a group of native radios that share one `name`, and `RadioGroup.Item`, one `<input type="radio">` each.

```js
import { Field, RadioGroup } from '@paltaio/ui';
```

## Examples

Render the group from a `Field` and spread `props` onto `RadioGroup.Root`, so the label names the group and the description and error are read with it. An item with children renders as a `<label>` around the radio and its text:

```svelte
<script>
	let backups = $state('daily');
</script>

<Field label="Backups">
	{#snippet child({ props })}
		<RadioGroup.Root {...props} bind:value={backups} name="backups">
			<RadioGroup.Item value="daily">Daily</RadioGroup.Item>
			<RadioGroup.Item value="weekly">Weekly</RadioGroup.Item>
			<RadioGroup.Item value="off">Off</RadioGroup.Item>
		</RadioGroup.Root>
	{/snippet}
</Field>
```

In a row:

```svelte
<RadioGroup.Root value="5m" name="interval" orientation="horizontal" aria-label="Check every">
	<RadioGroup.Item value="1m">1 min</RadioGroup.Item>
	<RadioGroup.Item value="5m">5 min</RadioGroup.Item>
	<RadioGroup.Item value="1h">1 hour</RadioGroup.Item>
</RadioGroup.Root>
```

An option with a description. Give the item an `id` and no children, and lay out its own `<label>` and description; `aria-describedby` goes to the radio:

```svelte
<RadioGroup.Root {...props} bind:value={effort} name="effort">
	<div class="option">
		<RadioGroup.Item value="low" id="effort-low" aria-describedby="effort-low-description" />
		<label for="effort-low">Low</label>
		<p id="effort-low-description">Fewer steps per run. Answers come back fastest.</p>
	</div>
	<div class="option">
		<RadioGroup.Item value="high" id="effort-high" aria-describedby="effort-high-description" />
		<label for="effort-high">High</label>
		<p id="effort-high-description">Checks its own work before answering.</p>
	</div>
</RadioGroup.Root>
```

An item that cannot be picked:

```svelte
<RadioGroup.Item value="gpu" disabled>GPU, 8 vCPU and 1 GPU</RadioGroup.Item>
```

## Segmented

With `variant="segmented"` the items are segments of one track, the track of `Tabs` `segmented`, and the checked one is a filled key, the on look of `ToggleGroup`. It picks one of a few short options, such as an effort level or a layout, and it is still a radio group: the arrow keys check the item they reach, and it submits with its form.

| To                                            | Use                                     |
| --------------------------------------------- | --------------------------------------- |
| Pick exactly one of a few options             | `RadioGroup` with `variant="segmented"` |
| Switch each of a few known options on and off | `ToggleGroup`                           |
| Switch one setting or filter on and off       | `Toggle`                                |
| Pick one of many, or of a list from a server  | `Select`                                |
| Switch between panels                         | `Tabs`                                  |

```svelte
<RadioGroup.Root variant="segmented" size="sm" bind:value={effort} aria-label="Reasoning effort">
	<RadioGroup.Item value="low">Low</RadioGroup.Item>
	<RadioGroup.Item value="medium">Medium</RadioGroup.Item>
	<RadioGroup.Item value="high">High</RadioGroup.Item>
</RadioGroup.Root>
```

An `icon` goes before the label. Icon-only segments are named by their `aria-label`, shown the same words in a `Tooltip`:

```svelte
<RadioGroup.Root variant="segmented" value="start" aria-label="Alignment">
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<RadioGroup.Item {...props} value="start" icon={iconText} aria-label="Align start" />
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>Align start</Tooltip.Content>
	</Tooltip.Root>
	...
</RadioGroup.Root>
```

Every segment is as wide as the widest, and a width set on the root is shared equally. When the track is too narrow, labels end in an ellipsis; icons keep their size. The track never wraps or scrolls. Each segment is a `<label>` holding its radio, which covers the whole segment and takes every pointer event, so a click anywhere on it, and the hover that opens a `Tooltip`, is on the radio.

## RadioGroup.Root

| Prop            | Type                         | Default   | Notes                                                             |
| --------------- | ---------------------------- | --------- | ----------------------------------------------------------------- |
| `value`         | `string`                     |           | Bindable. The `value` of the checked item, or `undefined`         |
| `onValueChange` | `(value: string) => void`    |           | Called when the user checks an item                               |
| `name`          | `string`                     |           | The name the radios submit under. Generated when absent           |
| `required`      | `boolean`                    | `false`   | Blocks the form submit while no item is checked                   |
| `disabled`      | `boolean`                    | `false`   | Disables every item                                               |
| `variant`       | `'radio' \| 'segmented'`     | `'radio'` | Round radios before their labels, or segments of a track          |
| `size`          | `'sm' \| 'md'`               | `'md'`    | Segmented tracks 28px and 32px tall, the `Button` heights         |
| `orientation`   | `'vertical' \| 'horizontal'` |           | A column, or a row. `horizontal` for `segmented`, else `vertical` |
| `class`         | `ClassValue`                 |           |                                                                   |
| `ref`           | `HTMLDivElement`             |           | Bindable                                                          |

Renders a `<div role="radiogroup">` around the items. Other attributes, such as `id`, `aria-labelledby`, `aria-describedby`, and `aria-invalid` from a `Field`, or `aria-label` without one, go to it.

`onValueChange` is not called when `value` changes from your code, or when a form reset puts back the first value. A generated name starts with `palta-radio-group-` and is unique to the group.

## RadioGroup.Item

| Prop       | Type               | Default | Notes                                                               |
| ---------- | ------------------ | ------- | ------------------------------------------------------------------- |
| `value`    | `string`           |         | Required. The value the group takes when this item is checked       |
| `disabled` | `boolean`          | `false` | Shown, but never checked by the user                                |
| `icon`     | `IconData`         |         | Shown before the children                                           |
| `children` | `Snippet`          |         | The label, after the radio                                          |
| `class`    | `ClassValue`       |         | Goes to the `<label>` with `children`, and to the `<input>` without |
| `ref`      | `HTMLInputElement` |         | Bindable. The `<input>`                                             |

Renders an `<input type="radio">` with the group's `name`, `required`, and `disabled`. With `children` it sits in a `<label>` that holds them, so a click on the text checks it; without them, give it an `id` and point a `<label for>` at it. Other attributes, such as `id` and `aria-describedby`, go to the `<input>`.

In a `segmented` group the item is always a `<label>`, with the children in a `<span class="palta-segment-label">`. With `icon` and no children it is square and needs an `aria-label`; in development, one without a name logs a warning.

## Behavior

- A click on a radio or its label checks it.
- Checking grows the dot from the center over `--palta-duration-quick`. Under reduced motion it shows at once.
- Outside a segmented group, hover, on a pointer that can hover, turns the edge of an enabled, unchecked radio to `--palta-color-control-edge-hover`; a checked radio, and every radio of an invalid group, keeps its edge. Focus from the keyboard draws the focus ring of `Input`, and `aria-invalid="true"` on the root turns the edge of every radio to danger and its focus ring to `--palta-color-focus-danger`.
- A segmented root with `aria-invalid="true"` draws the danger edge around its track, and keyboard focus draws the danger focus ring 2px inside the focused segment. Without `aria-invalid` a segment's ring is `--palta-color-focus`, also 2px inside it.
- In forced colors a segmented track has a `CanvasText` edge, the checked segment is `Highlight` with `HighlightText`, a disabled segment is `GrayText`, and the focus ring is `CanvasText`, or `HighlightText` on the checked segment.
- In a segmented group, the checked segment is a key raised over the track, in `--palta-color-raised` with `--palta-shadow-raised`, and takes primary text; they fade in over `--palta-duration-quick`, and hover, on a pointer that can hover, gives an unchecked segment a faint fill and primary text. Nothing slides between segments, and the text keeps its weight. A disabled segment keeps its place and its look, with disabled text.
- A disabled item, or every item of a disabled root, has the disabled look of `Input`, and its label takes `--palta-color-content-disabled`.

## Keyboard

The radios are native, so the keys work as on any radio group.

| Key                     | Does                                                                           |
| ----------------------- | ------------------------------------------------------------------------------ |
| Tab, Shift+Tab          | Moves focus into the group, to the checked radio or else the first or last one |
| Arrow Down, Arrow Right | Checks the next radio, and goes round from the last to the first               |
| Arrow Up, Arrow Left    | Checks the previous radio, and goes round from the first to the last           |
| Space                   | Checks the focused radio when none is                                          |

The arrows skip disabled radios. In right-to-left text, from `dir` on the group or an ancestor, Arrow Left and Arrow Right swap.

## Forms

The checked radio submits its `value` under the group's `name`. While none is checked, nothing submits. With `required`, the browser blocks the submit while none is checked and moves focus to the first radio. `form.reset()` puts back the value the root had when it mounted.

```svelte
<form {onsubmit}>
	<Field label="Backups" required>
		{#snippet child({ props })}
			<RadioGroup.Root {...props} name="backups">
				<RadioGroup.Item value="daily">Daily</RadioGroup.Item>
				<RadioGroup.Item value="weekly">Weekly</RadioGroup.Item>
			</RadioGroup.Root>
		{/snippet}
	</Field>
	<Button type="reset">Reset</Button>
	<Button type="submit" variant="primary">Save</Button>
</form>
```

## Accessibility

The root has `role="radiogroup"` and `aria-required` with `required`. A `Field` names the root with its label through the `aria-labelledby` in `props`. Without a `Field`, set `aria-label` or `aria-labelledby` on the root. Each radio is named by its label.

## Styling hooks

- Root: `data-slot="radio-group"`, `data-variant`, `data-size`, and `data-orientation`. The items are `--palta-space-2` apart, or `--palta-space-4` across a row, in `--palta-text-small`.
- Item: `data-slot="radio-group-item"` on the `<label>`, and `data-slot="radio-group-radio"` on the `<input>`. A radio lines up with the first line of its label.
- The radio is a round 16px box with the fill, edge, hover, and focus ring of `Input`. Checked, it has a 6px dot in `--palta-color-action` and a soft action edge.
- Segmented: the root also has the class `palta-segments`; each item's `<label>` has the class `palta-segment`, and `data-icon-only` when it has an icon and no children; and each radio has the class `palta-segment-input` in place of `palta-radio`. The checked look keys on `:checked`.
