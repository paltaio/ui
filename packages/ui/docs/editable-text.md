# EditableText

`EditableText` is text that turns into a field where it stands, to edit it in place: a session or project name, a title, or a queued message. Its parts are `EditableText.Root`, `EditableText.Field`, `EditableText.Trigger`, and `EditableText.Cancel`.

```js
import { Button, EditableText } from '@paltaio/ui';
import { iconCheck, iconClose, iconEdit } from '@paltaio/ui/icons';
```

## Examples

Bind `value` and `editing` on the root, name the field with `label`, and put a `Button` in `EditableText.Trigger`, which starts editing and commits on the next click:

```svelte
<script>
	let name = $state('Deploy web tier');
	let editing = $state(false);
</script>

<div class="row">
	<EditableText.Root bind:value={name} bind:editing>
		<EditableText.Field label="Session name" class="name" />
		<EditableText.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					size="sm"
					variant="ghost"
					icon={editing ? iconCheck : iconEdit}
					aria-label={editing ? 'Done renaming' : 'Rename session'}
				/>
			{/snippet}
		</EditableText.Trigger>
	</EditableText.Root>
</div>

<style>
	.row {
		display: flex;
		align-items: flex-start;
		gap: var(--palta-space-3);
	}

	.row > :global(.name) {
		flex: 1;
	}

	.row > :global(.palta-button) {
		margin-block-start: calc((var(--palta-control-md) - var(--palta-control-sm)) / 2);
	}
</style>
```

Align the row to the start; the margin centers each button on the field's first line. Keep the same buttons in both states so the box keeps its width.

`value` follows the field as the user types. Check the text in `onCommit`:

```svelte
<script>
	let saved = 'Deploy web tier';

	function save() {
		if (name.trim()) saved = name.trim();
		name = saved;
	}
</script>

<EditableText.Root bind:value={name} bind:editing onCommit={save}>...</EditableText.Root>
```

### Multiline

`multiline` edits in a `<textarea>`. While editing, the text gains a line to type on, and the field grows with the text up to `maxRows` lines, then scrolls:

```svelte
<EditableText.Field multiline maxRows={6} label="Note" />
```

### Edit from the text

`editOn="dblclick"` starts editing on a double click on the text, and `editOn="click"` on a click. The caret goes where the press landed. The text becomes a button in the tab order: Enter, Space or F2 on it, or a screen reader activating it, starts editing in either mode, with the caret at the end:

```svelte
<EditableText.Field editOn="dblclick" label="Session name" />
```

A double tap on a touch screen does not reliably fire `dblclick`, so layouts for touch keep a visible `EditableText.Trigger` next to the text.

### Title in a heading

The field renders a `<span>`, so it can go inside a heading. It takes the heading's font, size, weight, line height and letter spacing, in the text and in the field:

```svelte
<h2 class="title">
	<EditableText.Root bind:value={title}>
		<EditableText.Field editOn="dblclick" label="Session title" />
	</EditableText.Root>
</h2>
```

### Placeholder

`placeholder` stands in for an empty value, in the text and in the field, in the placeholder color:

```svelte
<EditableText.Field multiline placeholder="Add a description" label="Description" />
```

### Cancel

`EditableText.Cancel` puts back the value from when editing started and turns editing off. Keep it in the row while not editing, hidden with `visibility: hidden`, so the field's box does not narrow when it shows:

```svelte
<EditableText.Cancel>
	{#snippet child({ props })}
		<Button
			{...props}
			size="sm"
			variant="ghost"
			icon={iconClose}
			aria-label="Cancel renaming"
			class={[!editing && 'idle']}
		/>
	{/snippet}
</EditableText.Cancel>

<style>
	.row > :global(.idle) {
		visibility: hidden;
	}
</style>
```

## EditableText.Root

Renders no element.

| Prop              | Type                         | Default | Notes                                                                   |
| ----------------- | ---------------------------- | ------- | ----------------------------------------------------------------------- |
| `value`           | `string`                     | `''`    | Bindable. Follows the field as the user types                           |
| `editing`         | `boolean`                    | `false` | Bindable                                                                |
| `onEditingChange` | `(editing: boolean) => void` |         | Called when the user starts editing, commits, or cancels                |
| `onCommit`        | `(value: string) => void`    |         | Called when the user commits                                            |
| `onCancel`        | `() => void`                 |         | Called when the user cancels, after the value is put back               |
| `disabled`        | `boolean`                    | `false` | Turns off `editOn`, and disables the trigger, Cancel, and an open field |

## EditableText.Field

Renders a `<span>`, which gets `class` and the attributes it does not name. Use one per root.

| Prop          | Type                    | Default | Notes                                                       |
| ------------- | ----------------------- | ------- | ----------------------------------------------------------- |
| `label`       | `string`                |         | Required. The accessible name of the field                  |
| `multiline`   | `boolean`               | `false` | Edits in a `<textarea>` instead of an `<input type="text">` |
| `maxRows`     | `number`                |         | Multiline. Lines the text shows and the field grows to      |
| `placeholder` | `string`                |         | Shown for an empty value, in the text and in the field      |
| `editOn`      | `'click' \| 'dblclick'` |         | A press on the text that starts editing. Without it, none   |
| `ref`         | `HTMLSpanElement`       |         | Bindable                                                    |

## EditableText.Trigger

Renders a `<button type="button">` with `children` in it, which gets `class` and the other attributes. With `child`, it renders your own element instead.

| Prop       | Type                   | Default | Notes                                                                                      |
| ---------- | ---------------------- | ------- | ------------------------------------------------------------------------------------------ |
| `child`    | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. With `child`, other attributes go unused |
| `children` | `Snippet`              |         | The content of the button                                                                  |
| `class`    | `ClassValue`           |         | Goes to the button, after `palta-plain-button`                                             |
| `ref`      | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                                     |

A click starts editing with the caret at the end, or commits while editing. `props` holds `data-state`, `data-disabled`, `disabled`, and an attachment that adds the listeners. Spread `props` onto a `<button>`, or a component that renders one, and name it with `aria-label` when it holds only an icon.

## EditableText.Cancel

Same props and the same `<button type="button">` as `EditableText.Trigger`. A click cancels while editing and does nothing otherwise. `props` holds `data-disabled`, `disabled`, and the attachment.

## Keyboard

| Key                   | Action                                                  |
| --------------------- | ------------------------------------------------------- |
| Enter, Space, F2      | On the text with `editOn`: starts editing               |
| Enter                 | One line: commits. Multiline: adds a line               |
| Ctrl+Enter, Cmd+Enter | Commits                                                 |
| Escape                | Cancels, and does not close a dialog or sheet around it |

Keys that confirm or cancel an input method composition are left to the input method.

## Behavior

- The field takes focus as it opens. From the trigger, the keyboard, or the app, the caret goes to the end; from a click or double click on the text with `editOn`, it goes to the character the press landed on, and no text is selected. A field that opens off screen scrolls into view.
- With `editOn="dblclick"`, a single press and drag on the text selects text to copy.
- A commit turns editing off and calls `onEditingChange`, then `onCommit`. A cancel puts back the value from when editing started, turns editing off, and calls `onEditingChange`, then `onCancel`. Starting from the text or the trigger calls `onEditingChange`.
- Focus moving from the field to the trigger or Cancel, or between them, keeps editing on. Focus moving anywhere else commits. Focus leaving the window keeps editing on.
- Setting `editing` from the app calls nothing: turning it on opens the field, and turning it off closes it with the value as typed.
- Toggle editing with `EditableText.Trigger`. Set `editing` from the app to open the field from elsewhere, such as a Rename menu item, or to close it, as when its row is removed or another row opens.
- A button of the app's own that toggles `editing` reads it as off while editing, because its press moved focus out of the field, which committed.
- Removing the field while editing calls nothing. The commit on focus loss waits for the end of the current script and skips a field that is gone by then, because Chromium reports focus leaving a field while it removes it.
- When editing ends with focus in the field or its buttons and the focused element goes away, focus goes back to the element editing started from, the trigger or the text, or to the element that had focus when the app opened the field. If that element is gone, focus goes to the first trigger, or else to the text.
- The text and the field sit at the same place, in the same font. The box has the padding of an Input, so one line of body text makes a box as tall as a medium control. While editing, the box takes the fill, edge and shadow of an Input, and the focus ring of one while the field has focus. They fade in over `--palta-editable-text-time` and fade out the same way.
- A one-line field is as tall as the text. A multiline field adds a line below the text, which grows in over the same time, and the rows below follow; ending takes it back. Toggling again partway reverses from where it is. The first line stays put while the box grows.
- The box is as wide as its text when its width comes from its content, in both states.
- One line of text ends in an ellipsis when it is longer than the width; multiline text past `maxRows` ends in one on its last line.
- With `editOn`, a pointer that can hover gives the box the hover fill and the text a text cursor, and the text's focus ring goes around the box. `disabled` turns `editOn` off: the text leaves the tab order and has no hover fill. A field open when `disabled` turns on stays open, disabled, until the app closes it.
- In forced colors, with `editOn`, a hovered text has a `Highlight` line inside its box. While editing, the field's placeholder is `GrayText`.

## Accessibility

With `editOn`, the text has `role="button"`, is in the tab order, and is named by its text, or by the placeholder when the value is empty. With `editOn="dblclick"`, its description comes from the `editOnDoubleClick` message ("Double-click, or press Enter or F2, to edit") of `Config`. While editing, the text is hidden from assistive technology. The field is named by `label`, and lists its keys in `aria-keyshortcuts`. Name the trigger and Cancel with `aria-label` when they hold only an icon.

## Styling hooks

- Box: `data-slot="editable-text"`, `data-state` (`view` or `editing`), `data-multiline`, `data-disabled`, and `data-edit-on` with the `editOn` value while it applies.
- Text: `data-slot="editable-text-preview"`, with `data-placeholder` when it shows the placeholder.
- Field: `data-slot="editable-text-input"` on the `<input>` or `<textarea>`.
- Default buttons: `data-slot="editable-text-trigger"` and `data-slot="editable-text-cancel"`. They have no look of their own: no margin, padding, border, or fill, and the font and color of their parent. Disabled, their text is `--palta-color-content-disabled`. Trigger `props` have `data-state` and `data-disabled`.
- `--palta-editable-text-time` on the box is the time of the fade and the added line, the panel duration by default. Set it to `0ms` to turn the animation off. Reduced motion sets it to `0ms`.
- `--palta-editable-text-inset-inline` and `--palta-editable-text-inset-block` on the box are how far the text sits inside the box's edge. A negative margin of these puts the text flush with the content around it: `margin: calc(-1 * var(--palta-editable-text-inset-block)) calc(-1 * var(--palta-editable-text-inset-inline))`.
