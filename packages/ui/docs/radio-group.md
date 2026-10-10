# RadioGroup

`RadioGroup` picks one of a few options that fit on screen together, such as an effort level or a backup schedule. Its parts are `RadioGroup.Root`, a group of native radios that share one `name`, and `RadioGroup.Item`, one `<input type="radio">` each.

```js
import { Field, RadioGroup } from '@palta/ui';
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

## RadioGroup.Root

| Prop            | Type                         | Default      | Notes                                                     |
| --------------- | ---------------------------- | ------------ | --------------------------------------------------------- |
| `value`         | `string`                     |              | Bindable. The `value` of the checked item, or `undefined` |
| `onValueChange` | `(value: string) => void`    |              | Called when the user checks an item                       |
| `name`          | `string`                     |              | The name the radios submit under. Generated when absent   |
| `required`      | `boolean`                    | `false`      | Blocks the form submit while no item is checked           |
| `disabled`      | `boolean`                    | `false`      | Disables every item                                       |
| `orientation`   | `'vertical' \| 'horizontal'` | `'vertical'` | A column, or a row that wraps                             |
| `class`         | `ClassValue`                 |              |                                                           |
| `ref`           | `HTMLDivElement`             |              | Bindable                                                  |

Renders a `<div role="radiogroup">` around the items. Other attributes, such as `id`, `aria-labelledby`, `aria-describedby`, and `aria-invalid` from a `Field`, or `aria-label` without one, go to it.

`onValueChange` is not called when `value` changes from your code, or when a form reset puts back the first value. A generated name starts with `palta-radio-group-` and is unique to the group.

## RadioGroup.Item

| Prop       | Type               | Default | Notes                                                               |
| ---------- | ------------------ | ------- | ------------------------------------------------------------------- |
| `value`    | `string`           |         | Required. The value the group takes when this item is checked       |
| `disabled` | `boolean`          | `false` | Shown, but never checked by the user                                |
| `children` | `Snippet`          |         | The label, after the radio                                          |
| `class`    | `ClassValue`       |         | Goes to the `<label>` with `children`, and to the `<input>` without |
| `ref`      | `HTMLInputElement` |         | Bindable. The `<input>`                                             |

Renders an `<input type="radio">` with the group's `name`, `required`, and `disabled`. With `children` it sits in a `<label>` that holds them, so a click on the text checks it; without them, give it an `id` and point a `<label for>` at it. Other attributes, such as `id` and `aria-describedby`, go to the `<input>`.

## Behavior

- A click on a radio or its label checks it.
- Checking grows the dot from the center over `--palta-duration-quick`. Under reduced motion it shows at once.
- Hover, on a pointer that can hover, lays `--palta-color-state-hover` over the edge. Focus from the keyboard draws the focus ring of `Input`.
- `aria-invalid="true"` on the root turns the edge and the focus ring of every radio to danger.
- A disabled item, or every item of a disabled root, has the disabled look of `Input`, and its label takes `--palta-color-content-disabled`.

## Keyboard

The radios are native, so the keys work as on any radio group.

| Key                     | Does                                                                           |
| ----------------------- | ------------------------------------------------------------------------------ |
| Tab, Shift+Tab          | Moves focus into the group, to the checked radio or else the first or last one |
| Arrow Down, Arrow Right | Checks the next radio, and goes round from the last to the first               |
| Arrow Up, Arrow Left    | Checks the previous radio, and goes round from the first to the last           |
| Space                   | Checks the focused radio when none is                                          |

The arrows skip disabled radios.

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

- Root: `data-slot="radio-group"` and `data-orientation`. The items are `--palta-space-2` apart, or `--palta-space-4` across a row, in `--palta-text-small`.
- Item: `data-slot="radio-group-item"` on the `<label>`, and `data-slot="radio-group-radio"` on the `<input>`. A radio lines up with the first line of its label.
- The radio is a round 16px box with the fill, edge, hover, and focus ring of `Input`. Checked, it has a 6px dot in `--palta-color-action` and a soft action edge.
