# Select

`Select` picks one value from a list that opens from a button with the look of a `Button`. Its parts are `Select.Root`, `Select.Trigger`, `Select.Content`, `Select.Item`, `Select.Group`, `Select.Label`, and `Select.Separator`.

```js
import { Button, Field, Icon, Input, Select } from '@paltaio/ui';
import { iconChip, iconGpu } from '@paltaio/ui/icons';
```

## Examples

Render the select from a `Field` and spread `props` onto `Select.Trigger`, so the label names it and the description and error are read with it:

```svelte
<script>
	let region = $state('');
</script>

<Field label="Region">
	{#snippet child({ props })}
		<Select.Root bind:value={region} name="region">
			<Select.Trigger {...props} placeholder="Pick a region" />
			<Select.Content>
				<Select.Item value="eu-west">eu-west</Select.Item>
				<Select.Item value="us-east">us-east</Select.Item>
				<Select.Item value="ap-south" disabled>ap-south</Select.Item>
			</Select.Content>
		</Select.Root>
	{/snippet}
</Field>
```

Groups with a label each, and a separator between them:

```svelte
<Select.Content>
	<Select.Group>
		<Select.Label>Europe</Select.Label>
		<Select.Item value="ams">Amsterdam</Select.Item>
		<Select.Item value="fra">Frankfurt</Select.Item>
	</Select.Group>
	<Select.Separator />
	<Select.Group>
		<Select.Label>Americas</Select.Label>
		<Select.Item value="yul">Montreal</Select.Item>
		<Select.Item value="nyc">New York</Select.Item>
	</Select.Group>
</Select.Content>
```

Rows with an icon, and a `detail` in a column at the end. An `Icon` first in the row takes the icon spacing:

```svelte
<Select.Item value="general" detail="2 vCPU, 8 GB">
	<Icon icon={iconChip} />General
</Select.Item>
<Select.Item value="gpu" detail="8 vCPU, 1 GPU">
	<Icon icon={iconGpu} />GPU
</Select.Item>
```

A value set from the start, with `items`, so the trigger shows its label before the list first opens and in server-rendered markup:

```svelte
<script>
	const efforts = [
		{ value: 'low', label: 'Low' },
		{ value: 'medium', label: 'Medium' },
		{ value: 'high', label: 'High' }
	];
</script>

<Select.Root value="medium" items={efforts} name="effort">
	<Select.Trigger aria-label="Effort" />
	<Select.Content>
		{#each efforts as item (item.value)}
			<Select.Item value={item.value}>{item.label}</Select.Item>
		{/each}
	</Select.Content>
</Select.Root>
```

A small trigger in a row with an `Input` and a `Button` of the same size:

```svelte
<Select.Root value="medium" items={sizes} name="worker-size">
	<Select.Trigger size="sm" aria-label="Worker size" />
	<Select.Content>...</Select.Content>
</Select.Root>
<Input size="sm" type="number" name="worker-count" aria-label="Worker count" />
<Button size="sm">Add</Button>
```

A `ghost` trigger in a toolbar, as wide as its label:

```svelte
<Select.Root bind:value={status} items={statuses}>
	<Select.Trigger variant="ghost" size="sm" aria-label="Status" />
	<Select.Content>...</Select.Content>
</Select.Root>
```

Your own trigger element, from the `child` snippet. Spread `props` onto a `<button>`; `label` is the label of the selected item, or `undefined`. Give its child elements `pointer-events: none`, as the default trigger does, or Tab and Shift+Tab in WebKit start from the pressed child:

```svelte
<Select.Trigger>
	{#snippet child({ props, label })}
		<button {...props} class="chip" aria-label="Effort">{label ?? 'Any effort'}</button>
	{/snippet}
</Select.Trigger>
```

## Select.Root

Renders no element.

| Prop            | Type                                 | Default | Notes                                                                                                         |
| --------------- | ------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------- |
| `value`         | `string`                             |         | Bindable. The `value` of the selected item; `''` or `undefined` while none is                                 |
| `onValueChange` | `(value: string) => void`            |         | Called when the user chooses an item with another value                                                       |
| `open`          | `boolean`                            | `false` | Bindable                                                                                                      |
| `onOpenChange`  | `(open: boolean) => void`            |         | Called when the trigger, an item, a key, or a press outside opens or closes it, and when `disabled` closes it |
| `name`          | `string`                             |         | Submits the value with the form under this name                                                               |
| `required`      | `boolean`                            | `false` | Blocks the form submit while no item is selected                                                              |
| `disabled`      | `boolean`                            | `false` | Disables the trigger, which then never opens the list                                                         |
| `dir`           | `'ltr' \| 'rtl'`                     |         | Defaults to the direction set on `Config`                                                                     |
| `items`         | `{ value: string; label: string }[]` |         | The label of each value, for the trigger                                                                      |

`onValueChange` is not called when `value` changes from your code, or when a form reset puts back the first value.

Without `items`, a value set from the start shows as the value itself until the list first opens.

## Select.Trigger

| Prop          | Type                          | Default  | Notes                                                                        |
| ------------- | ----------------------------- | -------- | ---------------------------------------------------------------------------- |
| `variant`     | `'soft' \| 'ghost'`           | `'soft'` | `ghost` for a picker in a toolbar or a line of text                          |
| `size`        | `'sm' \| 'md'`                | `'md'`   | The heights of the `Button` and `Input` sizes                                |
| `placeholder` | `string`                      |          | Shown in the placeholder color while no item is selected                     |
| `id`          | `string`                      |          | Defaults to an id of its own. A `Field` sets it                              |
| `required`    | `boolean`                     | `false`  | Same as `required` on the root. A `Field` with `required` sets it            |
| `child`       | `Snippet<[{ props, label }]>` |          | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`         | `HTMLElement`                 |          | Bindable. The trigger element, with or without `child`                       |

Renders a `<button type="button" role="combobox">` with the label of the selected item, or the placeholder, and a chevron at the end. It has the look of a `Button` of the same variant and size: fill, hover, press, and disabled, without the scale of a press. A `soft` trigger has the edge of an `Input`: an even 1px edge in `--palta-color-control-edge`, `--palta-color-control-edge-hover` on hover, over `--palta-shadow-field`. Both variants have the focus ring of an `Input`. While the list is open it has the look of a `Button` whose menu is open. The label is start-aligned and ends in an ellipsis when it does not fit; the placeholder and the chevron are in the tertiary color. `aria-invalid="true"` adds a `--palta-color-status-danger` edge, and turns the focus ring to `--palta-color-focus-danger`. A `soft` trigger fills the width of its container; a `ghost` one is as wide as its label. Other attributes, such as `aria-describedby` and `aria-invalid` from a `Field`, or `aria-label` without one, go to the button.

`props` holds `id`, `type`, `role`, `aria-haspopup`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `aria-required`, `disabled`, `data-state`, `data-placeholder`, and an attachment that adds the event listeners.

With `name` or `required` on the root, or `required` on the trigger, the trigger also renders a hidden `<input>` after itself that the form reads.

## Select.Content

| Prop         | Type                                     | Default    | Notes                                                   |
| ------------ | ---------------------------------------- | ---------- | ------------------------------------------------------- |
| `side`       | `'top' \| 'right' \| 'bottom' \| 'left'` | `'bottom'` | Flips to the opposite side when there is no room        |
| `align`      | `'start' \| 'center' \| 'end'`           | `'start'`  | Alignment along the side                                |
| `sideOffset` | `number`                                 | `4`        | Distance from the trigger in pixels                     |
| `duration`   | `number`                                 |            | Milliseconds of the open and close animations           |
| `easing`     | `string`                                 |            | CSS easing function of the open and close animations    |
| `to`         | `HTMLElement \| string`                  |            | Element, or selector, the content renders at the end of |
| `ref`        | `HTMLDivElement`                         |            | Bindable                                                |

Renders a `<div role="listbox">` while the list is open or closing. Without `to`, it renders at the end of the open `Dialog.Content` it is in, or else at the end of `document.body`. Content rendered into `document.body` takes the theme and font of the page; set `to` to an element inside a `data-theme` subtree to keep that subtree's. `start` and `end` follow the direction of the root.

The list stays 8px inside the viewport: it flips to the opposite side when its own side has no room and shifts along its side. It is at least as wide as the trigger, never wider or taller than the room it has, at most 20rem tall, and scrolls inside when its items do not fit.

Without `duration` and `easing` the list opens over `--palta-duration-menu` with `--palta-ease-enter` and closes over `--palta-duration-fast` with `--palta-ease-standard`. Set, each applies to opening and closing. Closing content runs the empty `palta-list-exit` animation for as long as it closes, and leaves the DOM when it ends. An `animation` set on the content replaces it, and closed content then stays in the DOM: on `[data-state='closed']`, add `palta-list-exit` to your list with the closing duration, as in `animation: my-exit 150ms, palta-list-exit 150ms`.

## Select.Item

| Prop       | Type             | Default | Notes                                                                                          |
| ---------- | ---------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `value`    | `string`         |         | Required                                                                                       |
| `label`    | `string`         |         | Shown by the trigger while selected, and matched by typeahead. Defaults to the text of the row |
| `detail`   | `string`         |         | Secondary text in a column at the end of the row, before the check                             |
| `disabled` | `boolean`        | `false` | Shown, but skipped by the keys and never chosen                                                |
| `children` | `Snippet`        |         | The row. Without it the row shows `label`                                                      |
| `ref`      | `HTMLDivElement` |         | Bindable                                                                                       |

Renders a `<div role="option">` with `aria-selected`, and a check at the end while selected. Every row keeps room for the check, so labels and details line up. The check ends as far from the end of the row as the label starts from its start. The detail is in the tertiary color with tabular digits, and is part of the name of the option but not of its `label`.

## Select.Group, Select.Label, and Select.Separator

`Select.Group` renders a `<div role="group">` around items that belong together. `Select.Label` renders a `<div>` with a heading for the items after it; inside a `Group` it names the group through `aria-labelledby`. `Select.Separator` renders a line between groups, hidden from assistive technology. The keys skip labels and separators.

## Keyboard

Focus stays on the trigger while the list is open, and the trigger takes every key.

| Key                                  | Closed                                                              | Open                                                                    |
| ------------------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Enter, Space                         | Opens the list                                                      | Chooses the highlighted item and closes the list                        |
| Arrow Down (also with Alt), Arrow Up | Opens the list                                                      | Moves the highlight to the next or previous item, and stops at the ends |
| Home, End                            |                                                                     | Moves the highlight to the first or last item                           |
| Page Up, Page Down                   |                                                                     | Moves the highlight ten items, and stops at the ends                    |
| Printable keys                       | Opens the list with the next item that starts with them highlighted | Highlights the next item that starts with them                          |
| Escape                               |                                                                     | Closes the list without changing the value                              |
| Tab, Shift+Tab                       |                                                                     | Closes the list without changing the value, and moves focus on          |

Enter and Space act on a fresh press, not on the repeats of a held key. Opening from the keyboard highlights the selected item, or else the first enabled one. Opening with the pointer highlights only the selected item, and nothing while none is selected. The list, and only the list, scrolls to the highlighted item. Disabled items are skipped. Typed letters add up for half a second, and a space typed among them is part of the search; the same letter typed again goes on to the next item that starts with it.

## Behavior

- A mouse or pen press on the trigger opens the list. Dragging onto an item and releasing there chooses it; releasing anywhere else chooses nothing. A tap opens the list on its click.
- The pointer over an item highlights it, so the keys go on from there. A click on an item chooses it and closes the list.
- Choosing an item, Escape, Tab, and a press outside close the list. Focus stays on, or goes back to, the trigger, except after Tab or a press outside, where focus goes on.
- A click on the `Field` label focuses the trigger without opening the list.
- Inside a `Dialog`, Escape closes the list and leaves the dialog open, and a press on the backdrop closes only the list.
- A disabled root never opens.
- Opening fades the list in and grows it a little out of the trigger's side; closing reverses it, faster. While closing the list takes no presses. Under reduced motion both are instant, also with `duration` set.
- In Firefox, only the first blocked submit moves focus to the trigger; a second one leaves focus where it is.

## Forms

With `name`, the value submits with the form under that name, and `form.reset()` puts back the value the root had when it mounted. With `required`, the browser blocks the submit while no item is selected and moves focus to the trigger. Without `name` nothing submits, and `required` still blocks the submit.

```svelte
<form {onsubmit}>
	<Field label="Effort" required>
		{#snippet child({ props })}
			<Select.Root name="effort">
				<Select.Trigger {...props} placeholder="Pick an effort level" />
				<Select.Content>
					<Select.Item value="low">Low</Select.Item>
					<Select.Item value="medium">Medium</Select.Item>
					<Select.Item value="high">High</Select.Item>
				</Select.Content>
			</Select.Root>
		{/snippet}
	</Field>
	<Button type="submit" variant="primary">Save</Button>
</form>
```

## Accessibility

The trigger has `role="combobox"`, `aria-haspopup="listbox"`, `aria-expanded`, and `aria-controls` pointing at the list while it is in the DOM, and `aria-activedescendant` pointing at the highlighted item while the list is open. The list has `role="listbox"` and the name of the trigger's label: `aria-labelledby` with the trigger's own `aria-labelledby`, or else with the ids of its `<label>` elements, such as the label of a `Field`, or else the trigger's `aria-label`. The text of the trigger is the label of the selected item, the value until that label is known, or the placeholder, so a trigger outside a `Field` needs an `aria-label`. Items have `role="option"` and `aria-selected`; disabled items have `aria-disabled`.

In forced colors a soft trigger has the `CanvasText` edge of a `Button`, a hovered trigger a `Highlight` line inside its box, and an invalid one a `CanvasText` line 1px inside its box, a second line inside the edge of a soft one, which the focus ring replaces while it has focus.

## Styling hooks

- Trigger: `data-slot="select-trigger"`, `data-variant`, `data-size`, `data-state="open"` or `"closed"`, `data-disabled` while the root is disabled, and `data-placeholder` while no item is selected. The text inside has `data-slot="select-value"`, and the form input `data-slot="select-form-input"`, which renders with the trigger in a `data-slot="select-control"` wrapper.
- Content: `data-slot="select-content"`, `data-state`, `data-size` with the size of the trigger, and `data-side` and `data-align` with the placement after flipping. It is on `--palta-color-surface-overlay` with `--palta-shadow-popover` and `--palta-radius-lg`, and stacks at `--palta-layer-popover`. In forced colors it has a 1px `CanvasText` edge inside its box.
- Items: `data-slot="select-item"`, `data-value`, `data-state="checked"` or `"unchecked"`, `data-highlighted`, and `data-disabled`. The highlighted item is on `--palta-color-state-selected`. The text, detail, and check inside have `data-slot="select-item-text"`, `"select-item-detail"`, and `"select-item-indicator"`.
- Group, label, and separator: `data-slot="select-group"`, `"select-label"`, and `"select-separator"`.
- On a coarse pointer, items are as tall as `--palta-row-h`.
- On a coarse pointer the trigger takes taps 44px tall without changing its size, through its `::after`. `--palta-button-hit-inline` and `--palta-button-hit-block` narrow the area as they do a Button's.
