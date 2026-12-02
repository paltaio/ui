# Textarea

`Textarea` is a native `<textarea>` that grows with its text from `rows` lines up to `maxRows`, then scrolls. It has the edge, states, and focus ring of `Input`.

```js
import { Button, Textarea } from '@paltaio/ui';
import { iconSend } from '@paltaio/ui/icons';
```

## Examples

```svelte
<Textarea aria-label="Release notes" />
<Textarea rows={2} maxRows={8} bind:value={notes} aria-label="Changes" />
```

Enter adds a line. Other keys are left to you, such as Ctrl+Enter or Cmd+Enter to send a note:

```svelte
<script>
	let draft = $state('');

	function send() {
		// ...
		draft = '';
	}
</script>

<form
	onsubmit={(event) => {
		event.preventDefault();
		send();
	}}
>
	<Textarea
		bind:value={draft}
		rows={1}
		maxRows={6}
		aria-label="Note"
		aria-keyshortcuts="Control+Enter Meta+Enter"
		onkeydown={(event) => {
			if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
				event.preventDefault();
				send();
			}
		}}
	/>
	<Button type="submit" variant="primary" icon={iconSend} aria-label="Send note" />
</form>
```

| Prop      | Type                  | Default | Notes                                                     |
| --------- | --------------------- | ------- | --------------------------------------------------------- |
| `value`   | `string \| null`      |         | Bindable                                                  |
| `rows`    | `number`              | `3`     | Lines shown when empty                                    |
| `maxRows` | `number`              |         | Lines it grows to before it scrolls. Without it, no limit |
| `ref`     | `HTMLTextAreaElement` |         | Bindable                                                  |

Other attributes go to the `<textarea>`.

## Behavior

- The height follows the text, one line at a time, between `rows` and `maxRows` lines, and shrinks again when text is deleted. Past `maxRows` the text scrolls inside the field.
- In browsers without `field-sizing: content`, the field keeps its `rows` height and scrolls.
- In browsers with `field-sizing: content` there is no resize handle. Elsewhere the handle drags vertically only. A disabled or read-only field has none.
- One row is as tall as a medium `Input` or `Button`.
- `disabled`, `readonly`, and `aria-invalid="true"` look as they do on `Input`, in forced colors too. In forced colors the placeholder is `GrayText`. On a coarse pointer the text is 16px.

## Styling hooks

`data-slot="textarea"`.
