# Switch

`Switch` turns on or off a setting that takes effect at once, such as automatic updates or outbound network access. It is a native `<input type="checkbox" role="switch">` drawn as a track with a thumb that springs across.

```js
import { Field, Switch } from '@paltaio/ui';
```

## Examples

Render the switch from a `Field` and spread `props` onto it. The switch sits before the label, with the description under the label, and a click on the label toggles it:

```svelte
<script>
	let updates = $state(true);
</script>

<Field
	label="Automatic updates"
	description="Hosts install security updates inside the update window."
>
	{#snippet child({ props })}
		<Switch {...props} bind:checked={updates} name="updates" />
	{/snippet}
</Field>
```

Act on the user's change with `onCheckedChange`, and keep `checked` in step with the result:

```svelte
<script>
	let egress = $state(false);

	async function save(next) {
		const response = await fetch('/api/egress', { method: 'PUT', body: JSON.stringify(next) });
		if (!response.ok) egress = !next;
	}
</script>

<Field label="Outbound network access">
	{#snippet child({ props })}
		<Switch {...props} bind:checked={egress} onCheckedChange={save} />
	{/snippet}
</Field>
```

`shape="pill"` draws a round thumb in a pill track:

```svelte
<Switch shape="pill" aria-label="Automatic updates" checked />
```

A small switch in a plain `<label>`:

```svelte
<label class="option">
	<Switch size="sm" name="notify" checked />
	Notify the owner
</label>
```

| Prop              | Type                         | Default     | Notes                                                               |
| ----------------- | ---------------------------- | ----------- | ------------------------------------------------------------------- |
| `checked`         | `boolean`                    | `false`     | Bindable                                                            |
| `onCheckedChange` | `(checked: boolean) => void` |             | Called when the user turns the switch on or off                     |
| `size`            | `'sm' \| 'md'`               | `'md'`      | A 32 by 18px track with a 12px thumb, or 26 by 14px with a 10px one |
| `shape`           | `'rounded' \| 'pill'`        | `'rounded'` | The corners of an `Input`, or a round thumb in a pill track         |
| `class`           | `ClassValue`                 |             | Goes to the `<span>` around the `<input>`                           |
| `ref`             | `HTMLInputElement`           |             | Bindable. The `<input>`                                             |

Other attributes, such as `name`, `value`, `disabled`, `id`, `aria-describedby`, `aria-invalid`, and event handlers, go to the `<input>`.

`onCheckedChange` is not called when `checked` changes from your code, or when a form reset puts back the first value.

## Behavior

- A click or a tap on the track or its label toggles it.
- The switch takes clicks and taps 24px tall, and 44px each way on a coarse pointer, without changing its size. Inside a `<label>` it keeps 24px. In a `Field` the track takes clicks and taps 24px tall on every pointer, up to its label (see the Layout section of `Field`). On a coarse pointer a track outside a label and a Field reaches 13px above and below and 6px past its ends, 15px and 9px at `sm`, and takes the taps on an earlier target within that distance, so keep that much space around it.
- Pressing stretches the thumb 3px toward the other side, 2px at `sm`. Releasing toggles it. A press that ends without a toggle, such as a touch that turns into a scroll, puts the thumb back.
- The thumb follows a horizontal drag. Released past the middle, the switch takes that side, and the click that ends the drag does not toggle it again. A vertical drag on a touch screen scrolls the page.
- In right-to-left text the thumb is on the right when off and a drag to the left turns it on. The text direction comes from `dir` or the CSS `direction` property.
- The thumb springs across, its leading edge ahead of the other, so it stretches a little on the way and settles without a bounce. The timing follows `--palta-duration-moderate`. A toggle while the thumb is moving turns it back from where it is, at the speed it has. A drag released with speed carries that speed on.
- The track fades to its new fill over `--palta-duration-quick`.
- Under reduced motion the thumb moves at once and a press does not stretch it.
- Hover, on a pointer that can hover, gives the track the hover edge of `Input` when off and `--palta-color-action-hover` when on. An invalid switch keeps its danger edge. Focus from the keyboard draws the focus ring of `Input` around the track.
- `aria-invalid="true"` turns the edge of the track to danger and the focus ring to `--palta-color-focus-danger`.

## Keyboard

| Key   | Does                                                       |
| ----- | ---------------------------------------------------------- |
| Space | Stretches the thumb while held, and toggles on its release |

## Forms

An on switch submits its `value`, or `on` without one, under its `name`; an off one submits nothing. `form.reset()` puts back the `checked` the switch had when it mounted.

## Accessibility

The control is a native checkbox with `role="switch"` and `aria-checked`, so screen readers announce it as a switch that is on or off. Inside a `Field` the label names it, and the description and the error are read with it. Without a `Field`, wrap it in a `<label>` with the text, or set `aria-label`. Name the setting in the label, not the state: the switch says whether it is on.

In forced colors the thumb is `CanvasText`, and `GrayText` when disabled; on and enabled, the track is `Highlight` with a `HighlightText` thumb. Hover, invalid and disabled edges of the track are those of `Input`.

## Styling hooks

- `data-slot="switch"`, `data-size`, `data-state="checked"` or `"unchecked"`, `data-pressed` while pressed, and `data-dragging` during a drag, on the `<span>`. During a drag `data-state` follows the side of the middle the thumb is on. `data-slot="switch-input"` on the `<input>`.
- `data-shape="rounded"` or `"pill"` on the `<span>`.
- The track is the `<input>`, with the focus ring and the `aria-invalid` and `disabled` edges of `Input`. Rounded, its corners are `--palta-radius-md`; pill, `--palta-radius-full`. Off, it is `--palta-color-control-fill-strong` inside the field edge and shadow of `Input`; on, it is `--palta-color-action`, edge and fill. Disabled, it is the off fill when off and `--palta-color-action` at 30% when on, inside the disabled edge of `Input`.
- The thumb is the `::after` of the `<span>`, 3px inside the track on every side, 2px at `sm`, with the corners of the track less that inset. It has the lit top edge and ring of `--palta-shadow-raised-inset`, both inside its box, under the sheen of solid controls: `--palta-color-content-tertiary` when off, and `--palta-color-on-action` on the action fill when on. Disabled, it is flat `--palta-color-content-disabled`.
