# ToggleGroup

`ToggleGroup` is a row of buttons that each switch on and off, any number at once, such as the event types a log shows. Its parts are `ToggleGroup.Root`, a toolbar drawn as one track, and `ToggleGroup.Item`, a button with `aria-pressed`.

```js
import { ToggleGroup } from '@paltaio/ui';
```

| To                                                  | Use                                     |
| --------------------------------------------------- | --------------------------------------- |
| Switch one setting or filter on and off             | `Toggle`                                |
| Switch each of a few known options on and off       | `ToggleGroup`                           |
| Pick exactly one of a few options                   | `RadioGroup` with `variant="segmented"` |
| Pick from a set that grows, such as agents or hosts | `DropdownMenu` with `CheckboxItem`s     |
| Switch between panels                               | `Tabs`                                  |

## Examples

Each item's `value` is in `value` while it is on. Put the label in a `<span>`, so it ends in an ellipsis when space runs short, and a count after it; the count shows a step dimmer than the label, in the regular weight:

```svelte
<script>
	let shown = $state(['messages', 'errors']);
</script>

<ToggleGroup.Root bind:value={shown} size="sm" aria-label="Event types">
	<ToggleGroup.Item value="messages"><span>Messages</span>128</ToggleGroup.Item>
	<ToggleGroup.Item value="tool-calls"><span>Tool calls</span>46</ToggleGroup.Item>
	<ToggleGroup.Item value="errors"><span>Errors</span>3</ToggleGroup.Item>
</ToggleGroup.Root>
```

Icon-only items, each named by its `aria-label` and shown the same words in a `Tooltip`:

```svelte
<ToggleGroup.Root value={['wrap']} aria-label="Log view">
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<ToggleGroup.Item {...props} value="wrap" icon={iconWrap} aria-label="Wrap lines" />
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>Wrap lines</Tooltip.Content>
	</Tooltip.Root>
	...
</ToggleGroup.Root>
```

## ToggleGroup.Root

| Prop            | Type                        | Default | Notes                                                   |
| --------------- | --------------------------- | ------- | ------------------------------------------------------- |
| `value`         | `string[]`                  | `[]`    | Bindable. The values of the items that are on           |
| `onValueChange` | `(value: string[]) => void` |         | Called with the new list when the user switches an item |
| `disabled`      | `boolean`                   | `false` | Disables every item                                     |
| `size`          | `'sm' \| 'md'`              | `'md'`  | Tracks 28px and 32px tall, the `Button` heights         |
| `class`         | `ClassValue`                |         |                                                         |
| `ref`           | `HTMLDivElement`            |         | Bindable                                                |

Renders a `<div role="toolbar">`. Other attributes, such as `aria-label`, go to it.

`value` lists values in the order the items appear, whatever order they were switched on in, so a value written to a URL stays the same. Values that no item has stay in the list, after the others.

## ToggleGroup.Item

| Prop       | Type                | Default | Notes                                                          |
| ---------- | ------------------- | ------- | -------------------------------------------------------------- |
| `value`    | `string`            |         | Required. The value the group lists while this item is on      |
| `disabled` | `boolean`           | `false` | Keeps its place and its on or off look, and ignores the user   |
| `icon`     | `IconData`          |         | Shown before the children. Without children the item is square |
| `children` | `Snippet`           |         | The label and a count                                          |
| `class`    | `ClassValue`        |         |                                                                |
| `ref`      | `HTMLButtonElement` |         | Bindable                                                       |

Renders a `<button type="button">` with `aria-pressed`. Other attributes, such as `aria-label`, `title`, and the `props` of a `Tooltip.Trigger`, go to it. It sets `type`, `aria-pressed`, `tabindex`, and `disabled` itself. An `onclick` that calls `preventDefault()` keeps the item as it was.

## Behavior

- A click, a tap, Space, or Enter switches the item and calls `onValueChange`. Setting `value` from outside does not call it.
- The track is the recessed `--palta-color-well`, with no edge. An item that is off is flat, with `--palta-color-content-secondary` text. The item that is on has primary text on a key filled with `--palta-color-raised` and edged with `--palta-shadow-raised`, which fade in over `--palta-duration-quick`. Hover, on a pointer that can hover, gives an item that is off a faint fill and primary text. Nothing moves, and the text keeps its weight.
- When the track is too narrow, items shrink: their padding gives way first, down to `--palta-space-2`, then their `<span>` labels end in an ellipsis; icons and counts keep their size. The track never wraps or scrolls.

## Keyboard

The group is one stop in the tab order.

| Key                     | Does                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Tab, Shift+Tab          | Moves focus to the item focused or clicked last, else the first one on, else the first |
| Arrow Right, Arrow Left | Moves focus to the next and previous item, going round                                 |
| Home, End               | Moves focus to the first and last item                                                 |
| Space, Enter            | Switches the focused item                                                              |

The arrows switch nothing, and skip disabled items. In right-to-left text, from `dir` on the group or an ancestor, Arrow Left moves to the next item. Arrow Up and Arrow Down, and any of these keys with Alt, Control, or Meta held, are left to the page.

## Accessibility

The root has `role="toolbar"`; name it with `aria-label` or `aria-labelledby`. Each item is a button with `aria-pressed`. An icon-only item needs an `aria-label`. In development, a root or an icon-only item without a name logs a warning.

Keyboard focus draws the focus ring 2px inside the focused item's edge, following its corners.

In forced colors the track has a `CanvasText` edge, an item that is on is `Highlight` with `HighlightText`, a disabled one is `GrayText`, and the focus ring is `CanvasText`, or `HighlightText` on an item that is on.

## Styling hooks

- Root: `data-slot="toggle-group"`, `data-size`, `data-disabled`. The track is the class `palta-segments`, the look of `Tabs` `segmented`.
- Item: `data-slot="toggle-group-item"`, `data-icon-only`, `data-disabled`, and the class `palta-segment`. The look of an item that is on keys on `[aria-pressed='true']`.
