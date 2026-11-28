# CodeInput

`CodeInput` is a field for a short code that the user copies from somewhere else, such as a 6-digit verification code or a pairing code printed by a command. It is one transparent `<input>` over a slot per character; it takes the code with spaces, hyphens, or lower case, and shows it in upper case, in groups.

```js
import { Button, CodeInput, Field } from '@paltaio/ui';
```

## Examples

A verification code from a text message. Inside a `Field` the code gets a label and a description; on its own, set `aria-label`:

```svelte
<script>
	let code = $state('');
</script>

<Field label="Verification code" description="The 6 digits in the text message.">
	{#snippet child({ props })}
		<CodeInput {...props} bind:value={code} length={6} group={3} name="code" placeholder="000000" />
	{/snippet}
</Field>
```

A pairing code of 8 Crockford base32 characters in two groups of four, such as `7K2M-9QAB`. A code that does not identify the user turns autofill off. The button is enabled once the code is complete, and the form shows the server's answer as the field's error:

```svelte
<script>
	let code = $state('');
	let error = $state('');
</script>

<form onsubmit={pair}>
	<Field
		label="Pairing code"
		description="8 characters, from the pair command on the server"
		{error}
		required
	>
		{#snippet child({ props })}
			<CodeInput
				{...props}
				bind:value={code}
				onValueChange={() => (error = '')}
				name="code"
				charset="base32"
				length={8}
				group={4}
				autocomplete="off"
			/>
		{/snippet}
	</Field>
	<Button type="submit" variant="primary" disabled={code.length < 8}>Pair</Button>
</form>
```

| Prop            | Type                      | Default           | Notes                                                                                                                                                |
| --------------- | ------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`         | `string`                  | `''`              | Bindable. The code in upper case, without separators. A value you set shows normalized and cut to `length`, and stays as set until the user edits it |
| `onValueChange` | `(value: string) => void` |                   | Called when an edit by the user changes the code, and not when your code sets `value`                                                                |
| `length`        | `number`                  |                   | Required. The number of characters in the code                                                                                                       |
| `group`         | `number`                  |                   | Characters per group. Without it the code shows in one group                                                                                         |
| `charset`       | `'digits' \| 'base32'`    | `'digits'`        | `0-9`, or Crockford base32: `0-9` and `A-Z` without `I`, `L`, `O`, and `U`                                                                           |
| `name`          | `string`                  |                   | The name of a hidden `<input>` that sends the code with the form                                                                                     |
| `placeholder`   | `string`                  |                   | Characters drawn one per empty slot, such as `000000`. See below                                                                                     |
| `autocomplete`  | `string`                  | `'one-time-code'` | Set `'off'` for a code that does not identify the user, such as a pairing code                                                                       |
| `class`         | `ClassValue`              |                   | Goes to the box                                                                                                                                      |
| `ref`           | `HTMLInputElement`        |                   | Bindable. The `<input>` the user types in                                                                                                            |

Other attributes, such as `id`, `required`, `disabled`, `readonly`, `autofocus`, `enterkeyhint`, `aria-*`, and event handlers, go to the `<input>` the user types in. `form` and `disabled` also go to the hidden one, so a disabled field sends nothing.

`placeholder` is read as a code is, so separators and characters outside the charset are dropped, and each of its characters shows in an empty slot until the user types into that slot. Slots past its length stay blank. The `<input>` gets the plain string as its `placeholder` attribute, so assistive technology can offer it as a hint; `value` never includes it.

## Normalization

Each edit reads the text of the field as a code:

1. Full-width characters, which some input methods type, become ASCII (Unicode NFKC).
2. Letters become upper case.
3. Spaces, hyphens, the Unicode hyphens and dashes from U+2010 to U+2015, and the minus sign U+2212 are dropped.
4. With `charset="base32"`, `I` and `L` become `1`, and `O` becomes `0`, as Crockford base32 decodes them.
5. Any other character outside the charset is dropped.

`7k2m 9qab`, `7K2M-9QAB`, and `7k2m-9qab` all give `7K2M9QAB`. With `group={4}` the field shows it in two groups of four slots. The text of the `<input>` is `7K2M 9QAB`, with a space between groups once the next group has a character.

## Editing

- Typing overwrites: a character typed before the end of the code replaces the character in the slot with the focus ring, and the caret moves to the next slot. At the end of a full code typing changes nothing, and text typed over a selection replaces it.
- After each edit the caret sits after the same code character as before the rewrite.
- Focus from Tab, the label, or `focus()` puts the caret after the last character. A click or a tap on a filled slot, with focus or to give it, puts the caret after that slot's character, and on an empty slot, after the last character. The slot the next character goes into shows the focus ring and the caret.
- The arrow keys move the caret, and with Shift the end of the selection, by one slot, across groups too. Home and End move it to the start of the code and past its last character.
- Backspace at the start of a group deletes the last character of the group before it.
- An edit that would make the code longer than `length` is handled in one of three ways. Inserted text that reads as exactly `length` code characters, such as the same code pasted again, replaces the value. An edit that replaces the whole value, in an empty field or over a full selection, keeps the first `length` characters. Any other edit is undone, and the text and the caret stay where they were.
- Paste, drop, and autofill insert at the caret and follow the rule above for a code that would get too long. Copying gives the text with its spaces, which reads back as the same code.
- While an input method composes text, the slots show the code the composition would give; the text of the `<input>` is rewritten when the composition ends.
- Enter submits the form, as in any text field. The field handles no keys of its own.

The field does not submit the form or move focus when the code is complete. Derive completeness from `value`, as the button above does, or from `data-complete`.

## Accessibility

Screen readers get one text field, named by the `Field` label, described by its description and error, with the grouped code as its value. The slots are `aria-hidden`. Nothing is announced when the code is complete.

The field is `type="text"` with `dir="ltr"`, `spellcheck="false"`, and `autocorrect="off"`. Digits get `inputmode="numeric"` and `autocapitalize="off"`; base32 gets `inputmode="text"` and `autocapitalize="characters"`.

In forced colors the slots draw the characters and the field's own text stays hidden. Hover turns the slots' edge `Highlight`, except in an invalid, read-only or disabled field. Each slot of an invalid field draws a second `CanvasText` line inside its edge; the active slot's focus ring replaces it while the field has focus, and in a selected slot it is `HighlightText`. The slots of a disabled field have `GrayText` edges and characters. The caret is `CanvasText`, a selected slot `Highlight` with `HighlightText`, and placeholder characters `GrayText`.

## Styling hooks

- `data-slot="code-input"` on the box, with `data-charset` and `data-complete` while the value has `length` characters. `data-slot="code-input-control"` on the `<input>`, and `"code-input-slot"` on each slot.
- Each character of `placeholder` is a `.palta-code-input-placeholder` in its slot, in `--palta-color-content-tertiary`.
- Each slot has `data-filled` while it holds a character, `data-selected` while its character is selected, and `data-active` while the caret is in it, with `data-caret` set to `start`, `end`, or `center` for where the caret is drawn: before the character or placeholder character, after the last character, or in an empty slot.
- A slot has the fill and edge of an `Input` box, 40px by 44px with 6px between slots and `--palta-space-4` between groups; on screens narrower than 600px, the `compact` breakpoint, 34px by 46px with 5px between slots and `--palta-space-3` between groups. The characters are `--palta-font-sans` at `--palta-text-title`, medium weight, with tabular digits.
- With focus, the active slot has the focus ring of an `Input` and a 2px caret that blinks, and stays still when reduced motion is requested. Selected slots take `--palta-color-selection`.
- In an invalid field each slot has a `--palta-color-status-danger` edge, and the focus ring is `--palta-color-focus-danger`. A read-only field has slots outlined in `--palta-color-border-default` and `--palta-color-content-secondary` characters; a disabled field has `--palta-color-border-subtle` edges and `--palta-color-content-disabled` characters.
