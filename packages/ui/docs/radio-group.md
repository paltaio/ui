# RadioGroup

`RadioGroup` picks one of a few options that fit on screen together, such as an effort level or a backup schedule. Its parts are `RadioGroup.Root`, a group of native radios that share one `name`, and `RadioGroup.Item`, one `<input type="radio">` each.

```js
import { Field, RadioGroup } from '@paltaio/ui';
```

| To                                                             | Use                                     |
| -------------------------------------------------------------- | --------------------------------------- |
| Pick one of a few short options in a form                      | `RadioGroup` with `variant="segmented"` |
| Pick one of a few options that each need a line of description | `RadioGroup` with `variant="card"`      |
| Switch each of a few known options on and off                  | `ToggleGroup`                           |
| Show one of a few views or filters, applied on press           | `ToggleGroup` with `type="single"`      |
| Switch one setting or filter on and off                        | `Toggle`                                |
| Pick one of many, or of a list from a server                   | `Select`                                |
| Switch between panels                                          | `Tabs`                                  |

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

With `variant="segmented"` the items are segments of one track, the track of `Tabs` `segmented`, and the checked one is a filled key, the on look of `ToggleGroup`. It picks one of a few short options in a form, such as an effort level, and it is still a radio group: the arrow keys check the item they reach, and it submits with its form.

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

Every segment is as wide as the widest, and a width set on the root is shared equally. When the track is too narrow, labels end in an ellipsis; icons keep their size. The track never wraps or scrolls. Each segment is a `<label>` holding its radio, which covers the whole segment and takes every pointer event, so a click anywhere on it, and the hover that opens a `Tooltip`, is on the radio. Segments take clicks and taps at least 24px tall, and 44px tall on a coarse pointer, over their own width. In a vertical track on a coarse pointer each segment is 41px tall, so the segments' 44px areas meet in the middle of the gaps between them.

## Cards

With `variant="card"` each item is a card that holds its radio, its label and a line of `description` under the label. The cards are a grid of up to `columns` equal columns, 1, 2 or 3:

```svelte
<script>
	let storage = $state('ssd');
</script>

<Field label="Storage">
	{#snippet child({ props })}
		<RadioGroup.Root {...props} variant="card" columns={3} bind:value={storage}>
			<RadioGroup.Item value="ssd" description="Fast reads and writes for databases.">
				SSD
			</RadioGroup.Item>
			<RadioGroup.Item value="hdd" description="Large volumes at a lower price.">
				HDD
			</RadioGroup.Item>
			<RadioGroup.Item value="archive" description="Kept for years and restored within hours.">
				Archive
			</RadioGroup.Item>
		</RadioGroup.Root>
	{/snippet}
</Field>
```

`Field` shows the `error` it is given; unset it once a card is picked, as below:

```svelte
<script>
	let retention = $state();
</script>

<Field label="Keep logs for" required error={retention ? undefined : 'Pick how long to keep logs.'}>
	{#snippet child({ props })}
		<RadioGroup.Root {...props} variant="card" columns={2} bind:value={retention}>
			<RadioGroup.Item value="30d" description="Older logs are deleted.">30 days</RadioGroup.Item>
			<RadioGroup.Item value="forever" description="Logs stay until you delete them.">
				Until deleted
			</RadioGroup.Item>
		</RadioGroup.Root>
	{/snippet}
</Field>
```

The root fills the width of its container, and the columns follow the group's own width: at least 30rem wide it has `columns` columns, and below that one, at any viewport width. In a box sized by its content, such as a popover, give the box a width. Cards in a row are as tall as the tallest, and more cards than columns wrap to the next row. Every arrow key moves to the next or previous card in page order, so Arrow Down goes to the next card, not the one below it.

Each card is a `<label>`, so a click anywhere on it checks its radio. The radio is named by the label alone and described by the description. An `aria-label` or `aria-labelledby` on the item names the radio in place of the label, and an `aria-describedby` on it is read after the description. A card draws no `icon`, and `size` and `orientation` have no effect on cards.

- A checked card has a filled radio, in `--palta-color-action` with a `--palta-color-on-action` dot as a checked `Checkbox`, an edge of `--palta-color-action` at 60%, and the fill `--palta-color-raised`. Checking moves nothing.
- Hover, on a pointer that can hover, gives an enabled, unchecked card the edge `--palta-color-border-strong` and the fill `--palta-color-control-fill-hover`; pressing one fills it with `--palta-color-state-selected`. A checked card does not change.
- `aria-invalid="true"` on the root turns the ring of every unchecked radio to `--palta-color-status-danger`. The cards keep their edges and fills.
- A disabled card keeps its place, with the edge `--palta-color-border-subtle`, disabled text and the not-allowed cursor. A disabled checked card keeps its fill, takes the edge `--palta-color-border-default`, and its radio is filled with `--palta-color-state-selected` and a disabled dot.
- Focus from the keyboard draws the focus ring 2px outside the card, in `--palta-color-focus-danger` when the group is invalid. The radio draws none.
- In forced colors the card edge is `CanvasText`, a checked card's edge is `Highlight` and 2px wide, and a disabled card's edge and text are `GrayText`. In an invalid group every card but the checked one draws a second `CanvasText` line inside its edge, which the focus ring replaces while the card has focus.

## RadioGroup.Root

| Prop            | Type                               | Default   | Notes                                                                    |
| --------------- | ---------------------------------- | --------- | ------------------------------------------------------------------------ |
| `value`         | `string`                           |           | Bindable. The `value` of the checked item, or `undefined`                |
| `onValueChange` | `(value: string) => void`          |           | Called when the user checks an item                                      |
| `name`          | `string`                           |           | The name the radios submit under. Generated when absent                  |
| `required`      | `boolean`                          | `false`   | Blocks the form submit while no item is checked                          |
| `disabled`      | `boolean`                          | `false`   | Disables every item                                                      |
| `variant`       | `'radio' \| 'segmented' \| 'card'` | `'radio'` | Round radios before their labels, segments of a track, or cards          |
| `size`          | `'sm' \| 'md'`                     | `'md'`    | Segmented tracks 28px and 32px tall, the `Button` heights                |
| `columns`       | `1 \| 2 \| 3`                      | `1`       | Cards only. The columns once the group is at least 30rem wide; one below |
| `orientation`   | `'vertical' \| 'horizontal'`       |           | A column, or a row. `horizontal` for `segmented`, else `vertical`        |
| `class`         | `ClassValue`                       |           |                                                                          |
| `ref`           | `HTMLDivElement`                   |           | Bindable                                                                 |

Renders a `<div role="radiogroup">` around the items. Other attributes, such as `id`, `aria-labelledby`, `aria-describedby`, and `aria-invalid` from a `Field`, or `aria-label` without one, go to it.

`onValueChange` is not called when `value` changes from your code, or when a form reset puts back the first value. A generated name starts with `palta-radio-group-` and is unique to the group.

## RadioGroup.Item

| Prop          | Type               | Default | Notes                                                                                                     |
| ------------- | ------------------ | ------- | --------------------------------------------------------------------------------------------------------- |
| `value`       | `string`           |         | Required. The value the group takes when this item is checked                                             |
| `disabled`    | `boolean`          | `false` | Shown, but never checked by the user                                                                      |
| `icon`        | `IconData`         |         | Shown before the children. Not drawn in a card                                                            |
| `description` | `string`           |         | Cards only. The line under the label, the radio's description                                             |
| `children`    | `Snippet`          |         | The label, after the radio                                                                                |
| `class`       | `ClassValue`       |         | Goes to the `<label>` with `children`, in a segmented group, or in a card, and to the `<input>` otherwise |
| `ref`         | `HTMLInputElement` |         | Bindable. The `<input>`                                                                                   |

Renders an `<input type="radio">` with the group's `name`, `required`, and `disabled`. With `children` it sits in a `<label>` that holds them, so a click on the text checks it; without them, give it an `id` and point a `<label for>` at it. Other attributes, such as `id` and `aria-describedby`, go to the `<input>`.

In a `segmented` group the item is always a `<label>`, with the children in a `<span class="palta-segment-label">`. With `icon` and no children it is square and needs an `aria-label`; in development, one without a name logs a warning.

In a `card` group the item is always a `<label>` card; see Cards for how its radio is named and described.

## Behavior

- A click on a radio or its label checks it.
- A radio takes clicks and taps 24px each way, and 44px on a coarse pointer when its label is outside it; a radio inside its label, and a card, keep 24px and the label takes the taps. Keep 12px between rows of radios whose labels sit outside them and whose descriptions hold links.
- Checking grows the dot from the center over `--palta-duration-quick`. Under reduced motion it shows at once.
- An enabled, unchecked radio in a `radio` or `card` group without `aria-invalid` has a `--palta-color-choice-edge` edge, at least 3:1 against every surface. Hover, on a pointer that can hover, turns it to `--palta-color-choice-edge-hover`; a checked radio, and every radio of an invalid group, keeps its edge.
- Focus from the keyboard draws the focus ring of `Input`. `aria-invalid="true"` on the root turns the edge of every radio to danger and its focus ring to `--palta-color-focus-danger`.
- A segmented root with `aria-invalid="true"` draws the danger edge around its track, and keyboard focus draws the danger focus ring 2px inside the focused segment. Without `aria-invalid` a segment's ring is `--palta-color-focus`, also 2px inside it.
- In forced colors a segmented track has a `CanvasText` edge, the checked segment is `Highlight` with `HighlightText`, a hovered unchecked one has a `Highlight` line inside its box, a disabled segment is `GrayText`, and the focus ring is `CanvasText`, or `HighlightText` on the checked segment. An invalid track's edge is 2px wide.
- In a segmented group, the checked segment is a key raised over the track, in `--palta-color-raised` with `--palta-shadow-raised`, and takes primary text; they fade in over `--palta-duration-quick`, and hover, on a pointer that can hover, gives an unchecked segment a faint fill and primary text. Nothing slides between segments, and the text keeps its weight. A disabled segment keeps its place and its look, with disabled text.
- A disabled item, or every item of a disabled root, has the disabled look of `Input`, and its label takes `--palta-color-content-disabled`.
- In forced colors a checked radio has a `Highlight` ring and dot, `GrayText` when disabled, and a disabled item's label is `GrayText`. Hover, invalid and disabled edges are those of `Input`; in a card group the card draws the invalid line in place of its radio.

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

- Root: `data-slot="radio-group"`, `data-variant`, `data-size`, `data-orientation`, and in a card group `data-columns`. The items are `--palta-space-2` apart, or `--palta-space-4` across a row, in `--palta-text-small`.
- Item: `data-slot="radio-group-item"` on the `<label>`, and `data-slot="radio-group-radio"` on the `<input>`. A radio lines up with the first line of its label.
- The radio is a round 16px box with the fill and focus ring of `Input`. Unchecked, its edge is `--palta-color-choice-edge`, and `--palta-color-choice-edge-hover` on hover. Checked, it has a 6px dot in `--palta-color-action` and an edge in the same color.
- Cards: the root holds a `<div class="palta-radio-cards" data-slot="radio-group-cards">`, the grid, with the cards `--palta-space-2` apart. Each card is a `<label class="palta-radio-card">` with `--palta-space-3` padding, holding the radio and a `<span class="palta-radio-card-text">` with the label, `<span class="palta-radio-card-label" data-slot="radio-group-item-label">` in `--palta-text-small` medium, and the description, `<span class="palta-radio-card-description" data-slot="radio-group-item-description">` in `--palta-text-caption` and `--palta-color-content-tertiary`. The label and the description balance their lines where the browser has `text-wrap-style: balance`. The root is a size container named `palta-radio-group`.
- Segmented: the root also has the class `palta-segments`; each item's `<label>` has the class `palta-segment`, and `data-icon-only` when it has an icon and no children; and each radio has the class `palta-segment-input` in place of `palta-radio`. The checked look keys on `:checked`.
