# Composer

`Composer` is a chat input of plain text with inline labels: files, mentions, commands, links, or kinds your app defines. A label is one unit that the caret steps over and Backspace removes whole. Typing a trigger character, such as `@` or `/`, opens a list of suggestions at the typed text. Its parts are `Composer.Root`, `Composer.Input`, `Composer.Picker`, `Composer.Item`, `Composer.Group`, `Composer.GroupLabel`, `Composer.Empty`, and `Composer.Send`. `Label` shows one label, and `LabelText` shows a sent value, without loading the editor.

```js
import {
	Button,
	DropdownMenu,
	DropZone,
	FileTrigger,
	Label,
	LabelText,
	Message,
	emptyValue
} from '@paltaio/ui';
import { Composer } from '@paltaio/ui/composer';
import { iconAttach, iconEntry, iconMembers } from '@paltaio/ui/icons';
```

`@paltaio/ui/composer` holds the editor, built on ProseMirror. `@paltaio/ui` holds `Label`, `LabelText`, and the value helpers, and no editor code, so a page that shows sent messages and no input loads none of it.

## Examples

A composer with `@` mentions, `/` commands at the start of the message, files from a drop, a paste or the file picker, and a menu on each label. Your app uploads the files and keeps their state with `updateLabel`:

```svelte
<script>
	let composer;
	let value = $state(emptyValue());
	let query = $state(null);
	let next = 1;
	const icons = { file: iconEntry, mention: iconMembers };

	const people = $derived(query?.char === '@' ? search(query.text) : []);

	// The labels for the files; each upload reports to its label.
	function start(files) {
		return files.map((file) => {
			const id = `upload-${next++}`;
			upload(file, {
				progress: (progress) => composer.updateLabel(id, { status: 'uploading', progress }),
				done: (uploadId) =>
					composer.updateLabel(id, { status: 'ready', data: { upload: uploadId } }),
				failed: () => composer.updateLabel(id, { status: 'error' })
			});
			return { id, kind: 'file', text: file.name };
		});
	}

	// Empties the composer at once, so text typed while the message posts stays, and puts the
	// message back if the post fails.
	async function send(message) {
		value = emptyValue();
		try {
			await post(message);
		} catch {
			value = message;
		}
	}
</script>

{#snippet chip(label, state)}
	<Label
		text={label.text}
		icon={icons[label.kind]}
		description={label.kind === 'mention' ? 'Person' : 'File'}
		status={state.status}
		progress={state.progress}
	>
		{#snippet actions()}
			<DropdownMenu.Item onSelect={() => composer.removeLabel(label.id)}>Remove</DropdownMenu.Item>
		{/snippet}
	</Label>
{/snippet}

<DropZone onFiles={(files) => composer.insertLabel(...start(files))}>
	<Composer.Root
		bind:this={composer}
		bind:value
		bind:query
		triggers={[{ char: '@' }, { char: '/', start: 'input' }]}
		onFiles={start}
		label={chip}
		onSubmit={send}
	>
		<Composer.Input label="Message" placeholder="Write a message" />
		<Composer.Picker>
			{#each people as person (person.id)}
				<Composer.Item
					value={person.id}
					label={{ kind: 'mention', text: `@${person.handle}`, data: { user: person.id } }}
				>
					{person.name}
				</Composer.Item>
			{:else}
				<Composer.Empty>No people match</Composer.Empty>
			{/each}
		</Composer.Picker>
		<FileTrigger onFiles={(files) => composer.insertLabel(...start(files))}>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" icon={iconAttach} aria-label="Attach files" />
			{/snippet}
		</FileTrigger>
		<Composer.Send />
	</Composer.Root>
</DropZone>
```

Files dropped onto the text, or pasted into it, go to `onFiles` and land where they were dropped or at the caret. Files dropped elsewhere in the `DropZone`, or picked with the `FileTrigger`, go in at the caret through `insertLabel`. The composer does not empty itself after `onSubmit`: set `value`, or call `clear()`, when the message is taken.

### Waiting for uploads

`canSubmit` decides whether Enter, `Composer.Send` and `submit()` send. This one waits for every upload:

```svelte
<script>
	import { Composer } from '@paltaio/ui/composer';
	import { SvelteSet } from 'svelte/reactivity';

	// The ids of the labels still uploading: add each in `start`, delete it when its upload ends.
	const uploading = new SvelteSet();
	const hasContent = (v) => v.pieces.some((p) => typeof p !== 'string' || /\S/.test(p));
</script>

<Composer.Root canSubmit={(v) => hasContent(v) && uploading.size === 0}>...</Composer.Root>
```

### A command that acts at once

An item with neither `label` nor `text` only removes the trigger and the query and calls `onSelect`:

```svelte
<Composer.Item value="clear" onSelect={() => composer.clear()}>/clear</Composer.Item>
```

### Sent messages

`LabelText` renders a value as text with its labels, inside `Message.Body` or anywhere text goes. Pass the same kind of snippet the composer takes, so labels look the same before and after sending:

```svelte
<Message.Root align="end" variant="bubble">
	<Message.Body>
		<LabelText {value}>
			{#snippet label(label)}
				<Label text={label.text} icon={icons[label.kind]} href={label.href} />
			{/snippet}
		</LabelText>
	</Message.Body>
</Message.Root>
```

## The value

```ts
type ComposerValue = { version: 1; pieces: (string | LabelValue)[] };

type LabelValue = {
	type: 'label';
	id: string;
	kind: string;
	text: string;
	href?: string;
	data?: { [key: string]: JsonValue };
};

type LabelInit = Omit<LabelValue, 'type' | 'id'> & { id?: string };
```

Strings hold `"\n"` for line breaks. `id` is unique within the value and stays with the label through edits, moves, and cut and paste. `text` is the label's plain-text form: a file name, `@name`, `/command`. `href` is an `http:`, `https:` or `mailto:` URL. `data` holds your payload, such as an upload or user id, as JSON values.

Every value the composer writes is in normal form: no empty strings, no two strings in a row, line breaks as `"\n"`, no line break in label text, and each label id once.

| Helper                   | Returns                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| `emptyValue()`           | `{ version: 1, pieces: [] }`, a new object each call                                             |
| `toPlainText(value)`     | The pieces as one string, each label as its `text`                                               |
| `fromPlainText(text)`    | A value with the text and no labels, in normal form                                              |
| `normalize(value)`       | The value in normal form; `value` itself when it already is. A repeated id gets a new one        |
| `isComposerValue(input)` | Whether `input` has the shape of a version 1 value: use it on values from storage or the network |

`isComposerValue` checks the shape only, including each label's fields, the `href` scheme, and that `data` holds JSON values; pass the result through `normalize` for the normal form.

Labels pasted from elsewhere keep the `kind` and `data` their source wrote, so check them on the server when a message arrives.

## Composer.Root

Renders a `<div>` around its children, followed by a visually hidden status region.

| Prop            | Type                                            | Default        | Notes                                                                                  |
| --------------- | ----------------------------------------------- | -------------- | -------------------------------------------------------------------------------------- |
| `value`         | `ComposerValue`                                 | `emptyValue()` | Bindable. Written on every change of the text or the labels                            |
| `onValueChange` | `(value: ComposerValue) => void`                |                | Called when the user or a method changes the value                                     |
| `onSubmit`      | `(value: ComposerValue) => void`                |                | Called by the send keys, `Composer.Send` and `submit()` while `canSubmit` holds        |
| `canSubmit`     | `(value: ComposerValue) => boolean`             |                | Defaults to: the value holds a label or a character other than whitespace              |
| `triggers`      | `{ char: string; start?: 'word' \| 'input' }[]` | `[]`           | Characters that open the picker                                                        |
| `query`         | `{ char: string; text: string } \| null`        | `null`         | Bindable. The open trigger and the text typed after it                                 |
| `onQueryChange` | `(query) => void`                               |                | Called when the query opens, changes or closes                                         |
| `onFiles`       | `(files: File[]) => LabelInit[] \| void`        |                | Takes the files dropped onto or pasted into the text; returns the labels to insert     |
| `onReject`      | `(files: File[]) => void`                       |                | Called with the dropped or pasted files that `accept` turns away                       |
| `accept`        | `string`                                        |                | As on `<input accept>`: extensions, MIME types, and `image/*`                          |
| `multiple`      | `boolean`                                       | `true`         | With `false`, only the first accepted file goes to `onFiles`                           |
| `label`         | `Snippet<[LabelValue, LabelState]>`             |                | Renders each label in the editor. Defaults to a `Label` with its text and upload state |
| `disabled`      | `boolean`                                       | `false`        | Makes the text read-only and turns off sending and the picker                          |
| `ref`           | `HTMLDivElement`                                |                | Bindable                                                                               |

A `value` you set that differs from the last value the composer wrote replaces the text and empties the undo history, with the caret at the end. Setting the value it wrote, or `undefined`, changes nothing. A `value` with a label that fails the label rules of `isComposerValue` throws during the update. `onValueChange` is not called for a value you set.

A trigger with `start: 'word'`, the default, opens at the start of the message, after whitespace, a line break or a label. One with `start: 'input'` opens only as the first character of the message. The query is the text from the trigger to the caret: no whitespace, at most 64 characters, with a collapsed selection.

Without `onFiles`, a paste or a drop of files onto the text goes on, unprevented, to the elements around the editor, such as a `DropZone`. A paste that holds text and files pastes the text. A pasted image without a name is named from the `pastedImage` message and its type, as in `Pasted image.png`.

`LabelState` is `{ status: 'ready' | 'uploading' | 'error'; progress?: number; error?: string }`, from `updateLabel`.

### Methods

Through `bind:this`:

| Method                   | Does                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `insertLabel(...labels)` | Inserts the labels at the selection, replacing it, or at the end before the text first has focus. Returns their ids; a label without one gets one |
| `updateLabel(id, patch)` | Changes the label's `text`, `data` or `href`, and its upload `status`, `progress` and `error`. Never an undo step                                 |
| `removeLabel(id)`        | Removes the label                                                                                                                                 |
| `focus()`                | Focuses the text                                                                                                                                  |
| `clear()`                | Empties the value and the undo history                                                                                                            |
| `submit()`               | Sends as `Composer.Send` does                                                                                                                     |

Inserted labels are separated by spaces, and the last one is followed by a space unless whitespace or a line break follows it. An insert, a removal, and a move of a label are each one undo step, apart from the typing around them. `removeLabel` and `updateLabel` of an id that is not in the value do nothing. A label that fails the label rules of `isComposerValue`, given to `insertLabel` or `updateLabel`, makes the call throw a `RangeError`; an Item with such a `label` throws when it is chosen.

The upload state from `updateLabel` stays beside the value, never in it or in the undo history, and goes to the `label` snippet. It is kept while undo can bring the label back. `text`, `data` and `href` given to `updateLabel` stay with the label through undo and redo, so redoing the insert of a file that finished uploading shows the uploaded label.

## Composer.Input

| Prop          | Type             | Default | Notes                                                 |
| ------------- | ---------------- | ------- | ----------------------------------------------------- |
| `label`       | `string`         |         | The name of the text field. Or pass `aria-labelledby` |
| `placeholder` | `string`         |         | Shown while the value is empty                        |
| `rows`        | `number`         | `1`     | Lines shown when empty                                |
| `maxRows`     | `number`         | `8`     | Lines it grows to before it scrolls                   |
| `class`       | `ClassValue`     |         | Goes to the box                                       |
| `ref`         | `HTMLDivElement` |         | Bindable. The box                                     |

Renders the box, with the fill, edge and focus ring of a `Textarea`, holding the editable text: a multiline textbox. The box grows a line at a time from `rows` to `maxRows`, then scrolls. The server renders the value read-only in the same box, and the editor takes its place once it mounts. Other attributes go to the box.

## Composer.Picker

| Prop         | Type                           | Default   | Notes                                                |
| ------------ | ------------------------------ | --------- | ---------------------------------------------------- |
| `side`       | `'top' \| 'bottom'`            | `'top'`   | Flips to the opposite side when there is no room     |
| `align`      | `'start' \| 'center' \| 'end'` | `'start'` | Alignment along the side                             |
| `sideOffset` | `number`                       | `4`       | Distance from the query text in pixels               |
| `to`         | `HTMLElement \| string`        |           | Element, or selector, the list renders at the end of |
| `ref`        | `HTMLDivElement`               |           | Bindable                                             |

Renders a `<div role="listbox">` named by the `suggestions` message while a query is open, placed against the text typed after the trigger and kept inside the viewport. Without `to` it renders at the end of the open `Dialog.Content` it is in, or else of `document.body`. Its rows look like those of `Combobox`. While it shows no option it has no role and no name, and the status region reads the `Composer.Empty` text.

## Composer.Item

| Prop       | Type                     | Default | Notes                                                |
| ---------- | ------------------------ | ------- | ---------------------------------------------------- |
| `value`    | `string`                 |         | Required, unique within the picker                   |
| `label`    | `LabelInit`              |         | The label that replaces the trigger and the query    |
| `text`     | `string`                 |         | The text that replaces them, when `label` is not set |
| `onSelect` | `(event: Event) => void` |         | Called on commit with the key or click event         |
| `disabled` | `boolean`                | `false` | Shown, but skipped by the keys and never committed   |
| `detail`   | `Snippet`                |         | Secondary text at the end of the row                 |
| `children` | `Snippet`                |         | The row                                              |
| `ref`      | `HTMLDivElement`         |         | Bindable                                             |

Renders a `<div role="option">`. A commit replaces the trigger and the query with the label or the text, followed by a space unless whitespace follows, in one undo step, then calls `onSelect`.

## Composer.Group, Composer.GroupLabel, and Composer.Empty

`Composer.Group` renders a `<div role="group">` around options that belong together; a `Composer.GroupLabel` inside names it. `Composer.Empty` renders its children while the picker has no option.

## Composer.Send

| Prop       | Type                   | Default | Notes                                                                       |
| ---------- | ---------------------- | ------- | --------------------------------------------------------------------------- |
| `child`    | `Snippet<[{ props }]>` |         | Renders your own button; spread `props` onto it. Other attributes go unused |
| `children` | `Snippet`              |         | Replaces the send icon                                                      |
| `ref`      | `HTMLElement`          |         | Bindable                                                                    |

Renders a primary icon `Button` named by the `send` message, disabled while `canSubmit` is false or the root is disabled. A press keeps focus in the text, so an on-screen keyboard stays up. `props` holds `disabled` and an attachment that adds the listeners.

## Label

| Prop          | Type                                | Default   | Notes                                                                        |
| ------------- | ----------------------------------- | --------- | ---------------------------------------------------------------------------- |
| `text`        | `string`                            |           | Required                                                                     |
| `icon`        | `IconData`                          |           | Shown before the text                                                        |
| `description` | `string`                            |           | The spoken name of the kind, such as "File" or "Person"                      |
| `href`        | `string`                            |           | Makes the label a link, for an `http:`, `https:` or `mailto:` URL            |
| `status`      | `'ready' \| 'uploading' \| 'error'` | `'ready'` | Upload state                                                                 |
| `progress`    | `number`                            |           | Upload progress from 0 to 1. Unset while uploading, the bar is indeterminate |
| `actions`     | `Snippet`                           |           | `DropdownMenu.Item`s for the label's menu                                    |
| `class`       | `ClassValue`                        |           |                                                                              |
| `ref`         | `HTMLSpanElement`                   |           | Bindable                                                                     |

Renders a `<span>` that takes the font of the text around it and sits on its baseline, one line tall, so a line with a label is as tall as one without. Text longer than `--palta-label-max` (20rem) ends in an ellipsis, with the full text in `title`. With `actions`, a button named by the `labelActions` message, "Actions for {text}", opens a `DropdownMenu` of them.

Outside a composer, a label with a safe `href` is a link named by its text, and the icon is hidden from assistive technology. While uploading it has a `role="progressbar"` named "Uploading {text}", with a value once progress is known; a failed label shows the `uploadFailed` message.

Inside a composer, the label is a `role="img"` named by its description, its text, and its upload state ("File notes.txt, uploading"), and its menu button sits beside the image and takes no tab stop. A link label is not followed on click.

In forced colors a label has a `CanvasText` edge, its upload progress is `CanvasText`, and a hovered or open menu button a `Highlight` line inside its box.

## LabelText

| Prop    | Type                    | Default | Notes                                                           |
| ------- | ----------------------- | ------- | --------------------------------------------------------------- |
| `value` | `ComposerValue`         |         | Required                                                        |
| `label` | `Snippet<[LabelValue]>` |         | Renders one label. Defaults to a `Label` with `text` and `href` |
| `ref`   | `HTMLSpanElement`       |         | Bindable                                                        |

Renders a `<span>` that keeps line breaks and runs of spaces as typed. A label `href` other than `http:`, `https:` or `mailto:` is left out, so that label renders as text. Read by a screen reader, or copied, a sent message is its plain text.

## Keyboard

| Key                          | Picker closed                                                       | Picker open                                                          |
| ---------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Enter                        | Sends, if the value can be sent. On a touch screen, breaks the line | Commits the highlighted option                                       |
| Shift+Enter                  | Breaks the line                                                     | Breaks the line                                                      |
| Ctrl+Enter, Cmd+Enter        | Sends, if the value can be sent                                     | Commits the highlighted option                                       |
| Arrow Left, Arrow Right      | Next to a label, selects it; the next press moves past it           | Same; leaving the query closes the picker                            |
| Backspace, Delete            | Next to or on a label, removes it whole                             | Same                                                                 |
| Arrow Down, Arrow Up         | Moves the caret                                                     | Moves the highlight, skipping disabled options, and wraps            |
| Tab                          | Moves focus on                                                      | Commits the highlighted option                                       |
| Shift+Tab                    | Moves focus back                                                    | Closes the picker and moves focus back                               |
| Escape                       | Left to your app                                                    | Closes the picker and keeps the text; it stays closed for that query |
| Space                        | Types a space                                                       | Types a space, which ends the query                                  |
| Shift+F10, the Menu key      | With a label that has actions selected, opens its menu              | Same                                                                 |
| Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y | Undo, redo                                                          | Same                                                                 |

With no option highlighted, Enter, Ctrl+Enter, Cmd+Enter and Tab act as with the picker closed.

Keys that confirm or cancel an input method composition are left to the input method: they never send, break the line, or commit. Other keys go on to your app. In the label's menu, Escape or a choice closes it and puts focus back in the text with the label selected.

## Behavior

- A click on a label selects it. A right click on a label with actions opens its menu; a right click on text keeps the browser's menu. A click on the menu button opens the menu with focus in it.
- A label dragged with the mouse moves to where it is dropped, with its id, in one undo step; with Ctrl, or Option on macOS, the copy gets a new id. On a touch screen a label moves by cut and paste.
- Copy writes the plain text, and HTML in which each label carries its fields. A cut and paste keeps a label's id; a copy and paste gives the copy a new one. Pasted HTML from elsewhere arrives as its plain text, without formatting.
- A press on `Composer.Send` or on an option keeps focus in the text.
- The picker opens against the typed query, above it unless there is no room, and closes when the query stops matching, the caret leaves it, the selection is not collapsed, the text loses focus, on Escape, or on a commit.
- On a coarse pointer the text is 16px, and Enter breaks the line.

## Accessibility

The text is a `role="textbox"` with `aria-multiline="true"`, `aria-autocomplete="list"` and `aria-haspopup="listbox"`, named by `label` or `aria-labelledby`. While the picker shows, `aria-controls` points at it and `aria-activedescendant` at the highlighted option, and focus stays in the text. The root's status region reads "{name} selected" when the arrow keys select a label, with ". Shift+F10 for actions" when it has a menu, and the `Composer.Empty` text once when the options run out. Sending is for your app to announce, for example through a `MessageScroller` status.

In forced colors a hovered field's edge is `Highlight`, the placeholder is `GrayText`, and a disabled composer's text and edge, and the labels in it, are `GrayText`.

## Styling hooks

- Root: `data-slot="composer"`, `data-disabled`, and `data-empty` while the value is empty. Status region: `data-slot="composer-status"`.
- Input: the box has `data-slot="composer-input"`; the text has `data-slot="composer-editable"`. The query text is a `<span data-slot="composer-query">`.
- Labels in the text: `data-slot="composer-label"`, with `data-selected` while selected.
- Picker: `data-slot="composer-picker"`, `data-side` and `data-align`. In forced colors it has a 1px `CanvasText` edge inside its box. Options: `data-slot="composer-item"`, `data-value`, `data-highlighted`, and `data-disabled`. Group, group label, and empty row: `data-slot="composer-group"`, `"composer-group-label"`, and `"composer-empty"`. Send: `data-slot="composer-send"`.
- Label: `data-slot="label"`, `data-kind`, `data-status`, and `data-selected` in a composer. `--palta-label-max` sets the width at which its text truncates. LabelText: `data-slot="label-text"`.
