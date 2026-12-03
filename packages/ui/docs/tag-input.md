# TagInput

`TagInput` is a text field that collects a list of short words, such as labels on an item or keywords in a filter bar. Each word shows as a chip with a remove button before the field, in a box with the look of an `Input`; the box wraps to more lines as chips are added.

```js
import { Field, TagInput } from '@paltaio/ui';
```

## Examples

Give every tag input a label. Inside a `Field` it gets one, with its id, description and error. `normalize` maps each typed word to the one that is stored, here in lowercase:

```svelte
<script>
	let labels = $state(['frontend', 'backend']);
</script>

<Field label="Labels" description="Saved in lowercase.">
	{#snippet child({ props })}
		<TagInput
			{...props}
			bind:value={labels}
			normalize={(text) => text.trim().toLowerCase()}
			placeholder="Add a label"
		/>
	{/snippet}
</Field>
```

On its own, set `aria-label`. `class` goes to the box, which fills the width of its container; set a width on it through `class`, such as in a filter bar:

```svelte
<script>
	let keywords = $state([]);
</script>

<TagInput bind:value={keywords} size="sm" class="keywords" aria-label="Keywords" />

<style>
	:global(.keywords) {
		inline-size: 14rem;
	}
</style>
```

To read and write the words as one comma-joined string, such as a setting stored as text, split the string for `value` and join the array in `onValueChange`:

```svelte
<script>
	let { setting = $bindable('') } = $props();
</script>

<TagInput
	value={setting
		.split(',')
		.map((word) => word.trim())
		.filter(Boolean)}
	onValueChange={(words) => (setting = words.join(', '))}
	aria-label="Hosts"
/>
```

| Prop            | Type                        | Default                 | Notes                                                               |
| --------------- | --------------------------- | ----------------------- | ------------------------------------------------------------------- |
| `value`         | `string[]`                  | `[]`                    | Bindable. The words, in the order they were added                   |
| `onValueChange` | `(value: string[]) => void` |                         | Called with a new array after each change the user makes            |
| `normalize`     | `(text: string) => string`  | `(text) => text.trim()` | Maps each typed part to the stored word; an empty result drops it   |
| `size`          | `'sm' \| 'md'`              | `'md'`                  | 28px and 32px tall with one line of chips, as `Button`              |
| `placeholder`   | `string`                    |                         | Shown while there are no words                                      |
| `required`      | `boolean`                   | `false`                 | Set on the `<input>` as `aria-required="true"`, never as `required` |
| `disabled`      | `boolean`                   | `false`                 | Disables the field and every remove button                          |
| `class`         | `ClassValue`                |                         | Goes to the box                                                     |
| `ref`           | `HTMLInputElement`          |                         | Bindable. The `<input>`                                             |

Other attributes, such as `id`, `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-invalid`, and event handlers, go to the `<input>`. `TagInput` takes no `name`, `form`, `list`, `dir`, `readonly` or `aria-required`. It sets `autocomplete="off"`, `spellcheck="false"`, `autocapitalize="off"` and `autocorrect="off"` on the `<input>`, and takes none of those four.

## Value

- Typed text is split on commas. Each part goes through `normalize`, and a part whose result is empty, is already in the list, or came earlier in the same text is dropped. The rest are appended in order.
- Each change by the user sets `value` to a new array and calls `onValueChange` once with it, `[]` after the last word goes. An add that drops every part changes nothing and calls nothing. A `value` set from outside calls nothing.
- A `value` that holds a word more than once shows it once, the first kept, and warns in development. The component writes the list back only on the next change the user makes.

## Keyboard

The field is the component's one Tab stop; the remove buttons are out of the tab order.

In the field:

| Key                   | Does                                                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comma                 | Adds the text before the last comma and keeps the text after it. A paste or a drop that holds commas does the same                                                    |
| Enter                 | With text, adds it and empties the field, without submitting the form. In an empty field, leaves the key to the page or the form; a held key stops at the empty field |
| Ctrl+Enter, Cmd+Enter | With text, adds it and empties the field, and leaves the key to the page or the form                                                                                  |
| Backspace             | In an empty field, removes the last chip. A held key stops at the empty field                                                                                         |
| Arrow Left            | In an empty field, moves focus to the last chip's remove button                                                                                                       |

Focus that leaves the field for another element adds its text and empties it: a Save button pressed right after typing reads the word in `value`. Focus that leaves the window keeps the typed text in the field, and text still typed when the component unmounts is dropped.

On a remove button:

| Key          | Does                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------- |
| Enter, Space | Removes the chip and moves focus to the field                                                     |
| Arrow Left   | Moves focus to the previous chip's button; at the first chip, does nothing                        |
| Arrow Right  | Moves focus to the next chip's button, or past the last chip to the field                         |
| Backspace    | Removes the chip and moves focus to the previous chip's button, else the next one, else the field |
| Delete       | Removes the chip and moves focus to the next chip's button, else the field                        |
| Tab          | Moves focus to the next element after the box                                                     |
| Shift+Tab    | Moves focus to the field, which comes before the chips in the page                                |

In a right-to-left `Config` the arrow keys swap. Arrow keys with Alt, Ctrl or Meta held keep their browser meaning. A held Backspace or Delete on a chip removes one chip. Keys that confirm or cancel an input method composition are left to the input method, and the text is split once the composition ends.

## Pointer

A remove button takes clicks and taps 24px each way, on every pointer, without changing its size: 2px past its chip, half the space to the next one. A press on the box outside the field and the remove buttons puts the caret in the field. A press on a remove button keeps focus and the typed text where they are, and the click removes the chip and moves focus to the field. While a mouse or pen is over the chips, a removed chip keeps its space and nothing else moves, so a second click in the same place removes nothing; the chips close up once the pointer leaves them. While disabled, no key or press changes the value.

## Motion

A new chip fades in and settles into place while the text that made it fades out where it showed. When the last chip goes, the placeholder fades in after it. A removed chip fades out where it was while the chips after it and the field slide to their new places, and the box grows or shrinks to its new height over the same time (`--palta-duration-fast`). The remove button's hover fill and color fade over `--palta-duration-hover`. Under reduced motion nothing fades or slides: chips, the typed text and the placeholder appear and go at once.

## Accessibility

- Screen readers get one text field, named by the `Field` label or `aria-label`. While there are chips, its description starts with the words, joined in the `Config` locale, followed by the `Field`'s description and error.
- The field comes first in the page and the chips after it, shown before it, so a dialog that opens focuses the field. The chips are a list with an item per word; a chip that is fading out is `inert` and not in the list. Each remove button is named by the `removeTag` message with the word in place, such as "Remove frontend".
- A visually hidden status region announces each change: `tagsAdded` with the added words joined in the `Config` locale, such as "Added docs and design", and `tagRemoved` with the removed word. A dropped duplicate or empty part is silent.

| Message      | Default         |
| ------------ | --------------- |
| `removeTag`  | `Remove {tag}`  |
| `tagsAdded`  | `Added {tags}`  |
| `tagRemoved` | `Removed {tag}` |

## Styling hooks

- `data-slot="tag-input"` and `data-size` on the box, with `data-disabled` while disabled. `data-slot` on the other parts: `tag-input-list` (the `<ul>`, there only while there are chips or a chip fades out), `tag-input-tag` (each `<li>`, with `data-leaving` while it fades out), `tag-input-text`, `tag-input-remove`, `tag-input-control` (the `<input>`), `tag-input-words` and `tag-input-status`.
- The box carries `palta-input` and has the edge, fill, hover, focus ring, invalid and disabled looks of an `Input`. It wraps, with `--palta-space-1` between chips and between lines, and grows a line at a time.
- Chips are soft neutral `Badge`s, 20px tall, in the disabled tone while disabled. They sit 5px from the box's top, bottom and start edges at `md` and 3px at `sm`; a word too long for the box is cut with an ellipsis inside its chip.
- The field is at least 4rem wide. Once the chips and the field do not fit on one line, the field takes a line of its own under them, with its text in line with the chips' words.
- The remove button is 16px square, 2px inside the chip's end, with a 12px icon in `--palta-color-content-tertiary`. Hover, on a pointer that can hover, gives it a `--palta-color-state-hover` fill and the primary content color. A focused remove button draws the focus ring 2px inside its own edge.
- In forced colors each chip has a 1px `CanvasText` edge, and the remove icon is `ButtonText`; in a disabled field the chips' text, edge and icon are `GrayText`; hover gives the button a `Highlight` fill and a `HighlightText` icon. The placeholder is `GrayText`, also in a disabled field.
