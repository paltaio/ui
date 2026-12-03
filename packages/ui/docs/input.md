# Input

`Input` is a one-line text field: a native `<input>` in a box as tall as a `Button` of the same size, with an optional icon before the text and content after it, such as a clear button.

```js
import { Button, CopyButton, Field, Input, Kbd } from '@paltaio/ui';
import { iconClose, iconHide, iconSearch, iconShow } from '@paltaio/ui/icons';
```

## Examples

Give every input a label. Inside a `Field` it gets one, with its id and description; on its own, set `aria-label`:

```svelte
<Input placeholder="Filter hosts" aria-label="Filter hosts" />
<Input size="sm" type="number" min={1} value={7} aria-label="Days to keep" />
```

A search field with an icon and a button that clears it. A ghost icon `Button` in `end` fills the height of the box:

```svelte
<script>
	let query = $state('');
	let field = $state(null);
</script>

<Input
	bind:value={query}
	bind:ref={field}
	type="search"
	icon={iconSearch}
	aria-label="Search snapshots"
>
	{#snippet end()}
		{#if query}
			<Button
				variant="ghost"
				icon={iconClose}
				aria-label="Clear search"
				onclick={() => {
					query = '';
					field?.focus();
				}}
			/>
		{:else}
			<Kbd>/</Kbd>
		{/if}
	{/snippet}
</Input>
```

A password field with a button that shows the password:

```svelte
<script>
	let shown = $state(false);
</script>

<Input type={shown ? 'text' : 'password'} autocomplete="current-password" aria-label="Password">
	{#snippet end()}
		<Button
			variant="ghost"
			icon={shown ? iconHide : iconShow}
			aria-label="Show password"
			aria-pressed={shown}
			onclick={() => (shown = !shown)}
		/>
	{/snippet}
</Input>
```

A read-only value to copy, such as a key or an ID in a form: a mono font on the box, which the `<input>` inherits, focus or a click that selects the value, and a `CopyButton` in `end` named after the value:

```svelte
<script>
	const selectAll = (event) => event.currentTarget.select();
	// Safari puts the caret at the press after the click; a cancelled mouseup keeps the selection.
	const selectOnRelease = (event) => {
		event.preventDefault();
		event.currentTarget.select();
	};
</script>

<Field label="Access token" description="Sends events from your build server.">
	{#snippet child({ props })}
		<Input
			{...props}
			value={token}
			readonly
			class="token-field"
			onfocus={selectAll}
			onmouseup={selectOnRelease}
		>
			{#snippet end()}
				<CopyButton value={token} label="Copy token" />
			{/snippet}
		</Input>
	{/snippet}
</Field>

<style>
	:global(.token-field) {
		font-family: var(--palta-font-mono);
	}
</style>
```

| Prop    | Type                                                               | Default  | Notes                                                   |
| ------- | ------------------------------------------------------------------ | -------- | ------------------------------------------------------- |
| `type`  | `'text' \| 'email' \| 'password' \| 'search' \| 'number' \| 'url'` | `'text'` |                                                         |
| `size`  | `'sm' \| 'md'`                                                     | `'md'`   | 28px and 32px tall, as `Button`                         |
| `value` | `string \| number \| null`                                         |          | Bindable. A number, or `null` when empty, for `number`  |
| `icon`  | icon data                                                          |          | Shown before the text, hidden from assistive technology |
| `end`   | `Snippet`                                                          |          | Shown after the text                                    |
| `class` | `ClassValue`                                                       |          | Goes to the box                                         |
| `ref`   | `HTMLInputElement`                                                 |          | Bindable. The `<input>`                                 |

Other attributes, such as `name`, `placeholder`, `disabled`, `readonly`, `required`, `aria-invalid`, and event handlers, go to the `<input>`.

## Behavior

- The text never runs under the icon or the `end` content: they sit beside the `<input>` in the box, on the matching sides in a right-to-left page.
- A press on the box or the icon puts the caret in the field. A press on a button or link in `end` does not. A focused button in `end` draws the focus ring 2px inside its own edge.
- At rest the edge is a hairline in `--palta-color-control-edge`. A disabled field's edge is fainter.
- Hover, on a pointer that can hover, turns the edge of an enabled field to `--palta-color-control-edge-hover`; an invalid or read-only field keeps its edge.
- Focus, from the keyboard or a click, draws the 2px focus ring outside the edge, `--palta-focus-offset` from it, in `--palta-color-focus`. Focus changes no size or position.
- `aria-invalid="true"` turns the edge to `--palta-color-status-danger` and the focus ring to `--palta-color-focus-danger`. Pair it with a message, such as the `error` of a `Field`.
- `disabled` gives the field a flat `--palta-color-border-subtle` edge and text in `--palta-color-content-disabled`. `readonly` gives it a `--palta-color-border-default` edge, no fill, and the value in the secondary color.
- `disabled` also dims a ghost `Button` or a `Kbd` in `end` to `--palta-color-content-disabled`, and disables nothing there: a button in `end` stays pressable until it gets `disabled` too.
- `number` fields use tabular digits. The browser's own clear button in `search` fields is hidden; put a clear button in `end`.
- `url` fields take an absolute URL, such as `https://example.com`. When the value is committed, on leaving the field, on Enter, or before a press on a submit button, a bare host such as `example.com`, `example.com/status` or `localhost:3000` gets `https://` in front, and an `input` event updates the bound value before the `change` event goes on. Other values stay as typed: the browser rejects `intranet` or `/status` when the form is checked. A form submitted from a script while the field has focus gets the value as typed. Touch keyboards show their URL layout.
- On a coarse pointer the text is 16px. On a fine pointer it follows the type scale: `--palta-text-small` at `sm` and `--palta-text-body` at `md`.
- On a coarse pointer the field also takes taps over a band 44px tall, centered on the box, without changing its height: 8px above and below an `sm` field and 6px above and below an `md` one. Buttons in `end` take the band over their own width. Keep other targets at least that far from the field, as a `Field` does, or set `--palta-input-hit-block` on the field to the band's height, `0px` for the box.
- An autofilled field keeps the theme colors.
- In forced colors hover turns the edge `Highlight`; an invalid, read-only or disabled field keeps its edge on hover. An invalid field draws a second `CanvasText` line inside its edge, which the focus ring replaces while it has focus, and a disabled field's edge and text are `GrayText`. The chevron of a native `select` is `CanvasText`, and `GrayText` when disabled. A Button in `end` has a `CanvasText` focus ring, also in a selected Table row, Tree row or ListRow. The placeholder is `GrayText`, also in a disabled field.

## Styling hooks

- `data-slot="input"` and `data-size` on the box, `data-slot="input-control"` on the `<input>`, and `data-slot="input-end"` around the `end` content.
- The box has a `--palta-color-control-fill` fill, a 1px border in `--palta-input-edge` for its edge, `--palta-shadow-field` under it, and `--palta-radius-md`. An `Input` and a `Button` of one size line up edge to edge. The box fills the width of its container.
- `--palta-input-edge` on the box is the color of the edge: `--palta-color-control-edge` at rest, and set by hover, `readonly` and `aria-invalid`. An unchecked `Checkbox` or radio has `--palta-color-choice-edge` there, and `--palta-color-choice-edge-hover` on hover; a checked or indeterminate `Checkbox`, and a checked radio, set it on their own box.
- An icon `Button` or a `CopyButton` in `end` sits 2px inside the edge at `md` and 1px at `sm`, square, with its corners concentric to the box: 26px and 24px. A `Kbd` at the end sits as far from the end as from the top and bottom.
- The placeholder and the icon are `--palta-color-content-tertiary`.
- `--palta-input-hit-block` on the field or an ancestor is the height of the band that takes taps on a coarse pointer, 44px when unset, `0px` for the box. Buttons in `end` take the same height.
