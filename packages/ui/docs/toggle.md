# Toggle

`Toggle` is a `Button` that stays pressed or not, such as a filter that shows only the sessions waiting for an answer. It has `aria-pressed` and a pressed look.

```js
import { Toggle } from '@paltaio/ui';
```

| To                                                   | Use                                     |
| ---------------------------------------------------- | --------------------------------------- |
| Switch one setting or filter on and off              | `Toggle`                                |
| Switch each of a few known options on and off        | `ToggleGroup`                           |
| Show one of a few views or filters, applied on press | `ToggleGroup` with `type="single"`      |
| Pick one of a few short options in a form            | `RadioGroup` with `variant="segmented"` |
| Turn a setting on or off in a form                   | `Switch` or `Checkbox`                  |

## Examples

```svelte
<script>
	let waiting = $state(false);
</script>

<Toggle bind:pressed={waiting} size="sm" icon={iconFilter}><span>Waiting on you</span>4</Toggle>
```

Icon-only, named by its `aria-label` and shown the same words in a `Tooltip`:

```svelte
<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Toggle {...props} bind:pressed={pinned} variant="ghost" icon={iconPin} aria-label="Pin" />
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content>Pin</Tooltip.Content>
</Tooltip.Root>
```

## Props

| Prop              | Type                         | Default  | Notes                                                    |
| ----------------- | ---------------------------- | -------- | -------------------------------------------------------- |
| `pressed`         | `boolean`                    | `false`  | Bindable                                                 |
| `onPressedChange` | `(pressed: boolean) => void` |          | Called when the user switches it                         |
| `variant`         | `'soft' \| 'ghost'`          | `'soft'` |                                                          |
| `size`            | `'sm' \| 'md'`               | `'md'`   | 28px and 32px tall, the `Button` heights                 |
| `icon`            | `IconData`                   |          | Shown before the children. Without children it is square |
| `disabled`        | `boolean`                    | `false`  | Keeps its pressed fill, with disabled text               |
| `class`           | `ClassValue`                 |          |                                                          |
| `ref`             | `HTMLButtonElement`          |          | Bindable                                                 |

Renders a `Button` with `aria-pressed`, so other attributes go to the `<button>` as they do on `Button`. It has no `loading`, `href`, or `type`, and no `primary` or `danger` variant.

## Behavior

- A click, a tap, Space, or Enter switches `pressed` and calls `onPressedChange`. Setting `pressed` from outside does not call it.
- An `onclick` passed to it runs first; calling `preventDefault()` in it leaves `pressed` as it was.
- Not pressed, the label is in the secondary text color. Pressed, both variants are a key filled with `--palta-color-control-fill-strong` with the primary text color and no ring.
- With the label in a `<span>`, text after it is a count, a step dimmer than the label and in the regular weight.

## Accessibility

The button has `aria-pressed`, so screen readers announce it as a toggle button, pressed or not. An icon-only Toggle needs an `aria-label`; in development, one without a name logs a warning.

In forced colors every Toggle has a `CanvasText` edge, `GrayText` when disabled and `Highlight` while an enabled one that is not pressed is hovered. A pressed one is `Highlight` with `HighlightText`, a disabled pressed one is `GrayText`, and the focus ring, in place of the edge, is `CanvasText`, or the focus color the Toggle's container sets, such as `HighlightText` in a selected Tree row.

## Styling hooks

Everything `Button` sets, plus the class `palta-toggle` and `data-slot="toggle"`. The pressed look keys on `[aria-pressed='true']`.
