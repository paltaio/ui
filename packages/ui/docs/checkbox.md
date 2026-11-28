# Checkbox

`Checkbox` is a native `<input type="checkbox">` drawn as a field box with a check mark, or a dash while `indeterminate`. It turns one option on or off, such as a filter in a list, or a row in a "select all" group.

```js
import { Checkbox, Field } from '@paltaio/ui';
```

## Examples

Render the checkbox from a `Field` and spread `props` onto it. The checkbox sits before the label, and a click on the label toggles it:

```svelte
<script>
	let rollback = $state(true);
</script>

<Field label="Roll back on failure" description="A failed host returns to its last snapshot.">
	{#snippet child({ props })}
		<Checkbox {...props} bind:checked={rollback} name="rollback" />
	{/snippet}
</Field>
```

A "select all" box over a list. It is checked when every item is, and shows a dash when some are; checking or unchecking it sets them all:

```svelte
<script>
	const alerts = ['deploy-failed', 'backup-failed', 'disk-full'];
	let selected = $state(['deploy-failed']);
	const all = $derived(selected.length === alerts.length);
	const some = $derived(selected.length > 0 && !all);
</script>

<Field label="All alerts">
	{#snippet child({ props })}
		<Checkbox
			{...props}
			checked={all}
			indeterminate={some}
			onCheckedChange={(checked) => (selected = checked ? [...alerts] : [])}
		/>
	{/snippet}
</Field>
{#each alerts as alert (alert)}
	<Field label={alert}>
		{#snippet child({ props })}
			<Checkbox
				{...props}
				name="alerts"
				value={alert}
				checked={selected.includes(alert)}
				onCheckedChange={(checked) =>
					(selected = checked ? [...selected, alert] : selected.filter((value) => value !== alert))}
			/>
		{/snippet}
	</Field>
{/each}
```

A small checkbox in a plain `<label>`:

```svelte
<label class="option">
	<Checkbox size="sm" name="notify" checked />
	Notify the owner
</label>
```

| Prop              | Type                         | Default | Notes                                             |
| ----------------- | ---------------------------- | ------- | ------------------------------------------------- |
| `checked`         | `boolean`                    | `false` | Bindable                                          |
| `onCheckedChange` | `(checked: boolean) => void` |         | Called when the user checks or unchecks the box   |
| `indeterminate`   | `boolean`                    | `false` | Bindable. Draws a dash in place of the check mark |
| `size`            | `'sm' \| 'md'`               | `'md'`  | A 14px or 16px box                                |
| `class`           | `ClassValue`                 |         | Goes to the `<input>`, after `palta-checkbox`     |
| `ref`             | `HTMLInputElement`           |         | Bindable                                          |

Other attributes, such as `name`, `value`, `required`, `disabled`, `id`, `aria-describedby`, `aria-invalid`, and event handlers, go to the `<input>`.

`onCheckedChange` is not called when `checked` changes from your code, or when a form reset puts back the first value.

## Behavior

- A click on the box or its label toggles it, as on any checkbox.
- The box takes clicks and taps 24px each way, 44px on a coarse pointer, without changing its size. Inside a `<label>` the label takes the taps and the box keeps 24px; give label rows 44px of height on touch. In a `Field` the box takes clicks and taps 24px tall on every pointer, up to its label (see the Layout section of `Field`). On a coarse pointer a box outside a label and a Field reaches 14px past its edge, 15px at `sm`, and takes the taps on any target within that distance except a later Checkbox, radio, Switch or Button, so keep that much space around it.
- `indeterminate` is the native property: the box shows a dash and reads as mixed. The user's next toggle clears it and sets `checked`, and `bind:indeterminate` follows.
- Checking draws the check mark in, the short stroke first, over `--palta-duration-quick`; unchecking erases it in the other order. The dash grows from the start. Under reduced motion the marks show and go at once.
- An enabled, unchecked box has a `--palta-color-choice-edge` edge, at least 3:1 against every surface. Hover, on a pointer that can hover, turns it to `--palta-color-choice-edge-hover`; a checked, indeterminate, or invalid box keeps its edge. Focus from the keyboard draws the focus ring of `Input`.
- `aria-invalid="true"` turns the edge of an unchecked box to `--palta-color-status-danger` and the focus ring to `--palta-color-focus-danger`.
- In forced colors a checked or indeterminate box is `Highlight` with its mark in `HighlightText`, and `GrayText` with a `Canvas` mark when disabled; hover, invalid and disabled edges are those of `Input`.

## Keyboard

| Key   | Does                    |
| ----- | ----------------------- |
| Space | Toggles the focused box |

## Forms

A checked box submits its `value`, or `on` without one, under its `name`; an unchecked one submits nothing. Checked boxes that share a `name` submit an entry each. `required` blocks the submit while the box is unchecked. `form.reset()` puts back the `checked` the box had when it mounted.

## Accessibility

The control is the native checkbox, so screen readers announce its name, its state, and "mixed" while `indeterminate`. Inside a `Field` the label names it, and the description and the error are read with it. Without a `Field`, wrap it in a `<label>` with the text, or set `aria-label`.

## Styling hooks

- `data-slot="checkbox"` and `data-size` on the `<input>`.
- The box has the fill, focus ring, and `aria-invalid` and `disabled` looks of `Input`, with `--palta-radius-sm`. Unchecked, its edge is `--palta-color-choice-edge`, and `--palta-color-choice-edge-hover` on hover. Checked or indeterminate, the fill and the edge are `--palta-color-action` and the mark is `--palta-color-on-action`. Disabled and checked, the fill is `--palta-color-state-selected` and the mark is `--palta-color-content-disabled`.
- The marks are background layers in the text color, so `color` on the box recolors them.
- The `palta-checkbox` class on a bare `<input type="checkbox">` gives it the same look and marks. Set `data-size="sm"` for the small box.
