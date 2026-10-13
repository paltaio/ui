# EditableText

`EditableText` is text that turns into a field where it stands, to edit it in place: a session or project name, or a queued message. The field is an `Input`, or a `Textarea` with `multiline`. The app owns the button that turns editing on and off, and `editOn` lets a click or double click on the text turn it on too; the user commits or cancels from the field.

```js
import { Button, EditableText } from '@palta/ui';
import { iconCheck, iconEdit } from '@palta/ui/icons';
```

## Examples

Bind `value` and `editing`, name the field with `label`, and toggle `editing` from a button next to the text:

```svelte
<script>
	let name = $state('Deploy web tier');
	let editing = $state(false);
</script>

<EditableText bind:value={name} bind:editing label="Session name" />
<Button
	size="sm"
	variant="ghost"
	icon={editing ? iconCheck : iconEdit}
	aria-label={editing ? 'Done renaming' : 'Rename session'}
	onclick={() => (editing = !editing)}
/>
```

A click on the button while editing turns editing off and commits once.

`value` follows the field as the user types. Check the text in `onCommit`, which also runs when the button turns editing off:

```svelte
<script>
	let saved = 'Deploy web tier';

	function save() {
		if (name.trim()) saved = name.trim();
		name = saved;
	}
</script>

<EditableText bind:value={name} bind:editing label="Session name" onCommit={save} />
<Button
	size="sm"
	variant="ghost"
	icon={editing ? iconCheck : iconEdit}
	aria-label={editing ? 'Done renaming' : 'Rename session'}
	onclick={() => (editing = !editing)}
/>
```

### Multiline

`multiline` edits in a `Textarea` that opens a line taller than the text and grows from there up to `maxRows`:

```svelte
<EditableText bind:value={note} bind:editing multiline maxRows={6} label="Note" />
```

### Edit from the text

`editOn="dblclick"` starts editing on a double click on the text, and `editOn="click"` on a click. The caret goes where the press landed. The text becomes a button in the tab order: Enter, Space or F2 on it, or a screen reader activating it, starts editing in either mode, with the caret at the end:

```svelte
<EditableText bind:value={name} bind:editing editOn="dblclick" label="Session name" />
```

A double tap on a touch screen does not reliably fire `dblclick`, so layouts for touch keep a visible edit button next to the text.

### Placeholder

`placeholder` stands in for an empty value, in the text and in the field, in the placeholder color:

```svelte
<EditableText
	bind:value={description}
	bind:editing
	multiline
	placeholder="Add a description"
	label="Description"
/>
```

| Prop              | Type                         | Default | Notes                                                     |
| ----------------- | ---------------------------- | ------- | --------------------------------------------------------- |
| `value`           | `string`                     | `''`    | Bindable. Follows the field as the user types             |
| `editing`         | `boolean`                    | `false` | Bindable                                                  |
| `editOn`          | `'click' \| 'dblclick'`      |         | A press on the text that starts editing                   |
| `onEditingChange` | `(editing: boolean) => void` |         | Called when the user starts, commits, or cancels          |
| `onCommit`        | `(value: string) => void`    |         | Called on a commit, also when the app turns editing off   |
| `onCancel`        | `() => void`                 |         | Called when the user cancels, after the value is put back |
| `multiline`       | `boolean`                    | `false` | Edits in a `Textarea`                                     |
| `maxRows`         | `number`                     |         | Lines the multiline field grows to before it scrolls      |
| `placeholder`     | `string`                     |         | Shown for an empty value                                  |
| `label`           | `string`                     |         | Required. The accessible name of the field                |
| `disabled`        | `boolean`                    | `false` | Dims the text, disables the field, and turns off `editOn` |
| `ref`             | `HTMLDivElement`             |         | Bindable                                                  |

`class` and other attributes go to the outer `<div>`.

## Keyboard

| Key                   | Action                                                  |
| --------------------- | ------------------------------------------------------- |
| Enter, Space, F2      | On the text with `editOn`: starts editing               |
| Enter                 | One line: commits. Multiline: adds a line               |
| Ctrl+Enter, Cmd+Enter | Commits                                                 |
| Escape                | Cancels, and does not close a dialog or sheet around it |

Keys that confirm or cancel an input method composition are left to the input method.

## Behavior

- Turning editing on, from the app or the user, puts focus in the field with the caret at the end. A click or double click on the text with `editOn` puts the caret at the character it landed on, and selects no text.
- With `editOn="dblclick"`, a single press and drag on the text selects text to copy.
- The text stays where it is, and the field's fill, edge and shadow fade in around it. Turning editing off fades them out the same way.
- The height animates between the text and the field, and the rows around follow: a multiline field grows by a line as editing starts and shrinks back as it ends. Turning editing back mid-animation reverses from the height it has. The animation takes the panel duration with the standard easing; with reduced motion the swap is instant.
- The multiline field opens with one row more than the text has lines, at most `maxRows`, and grows like a `Textarea` after that.
- Commit turns editing off and calls `onEditingChange` and `onCommit`. Cancel puts back the value from when editing started, turns editing off, and calls `onEditingChange` and `onCancel`. Turning `editing` off from the app commits and calls `onCommit` only; turning it on calls nothing. Starting from the text with `editOn` calls `onEditingChange`.
- Leaving the field commits. Focus that moves to the element that had it before editing, such as the edit button, keeps editing on until that element turns editing off or focus moves on. Focus that leaves the window keeps editing on.
- After a commit or cancel by key, or editing turned off by the app while the field has focus, focus goes back to the element that had it before editing, such as the edit button. If that element is gone, focus goes to the text. Editing started from the text with `editOn` gives focus back to the text.
- One line of text ends in an ellipsis when it is longer than the width.
- With `editOn`, a pointer that can hover gives the text the hover fill and a text cursor. `disabled` turns `editOn` off: the text leaves the tab order and has no hover fill.

## Accessibility

With `editOn`, the text has `role="button"`, is in the tab order, and is named by its text, or by the placeholder when the value is empty. With `editOn="dblclick"`, its description comes from the `editOnDoubleClick` message ("Double-click, or press Enter or F2, to edit") of `Config`. The field is named by `label`.

## Styling hooks

`data-slot="editable-text"` on the outer `<div>`, with `data-state="view"` or `"editing"`, `data-multiline`, `data-disabled`, `data-edit-on` with the `editOn` value while it applies, and `data-animating` while the height animates. `data-slot="editable-text-view"` on the text, with `data-placeholder` when it shows the placeholder. The field is an `Input` or `Textarea` with their slots.
