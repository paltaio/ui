# CopyButton

`CopyButton` is a button that copies a value to the clipboard, for code, keys, IDs, and other values people paste elsewhere. For a moment after a click its icon shows whether the copy worked. With `showLabel` it also shows its label as text beside the icon, and the text changes with the result.

```js
import { CodeBlock, CopyButton } from '@paltaio/ui';
```

## Examples

Put it after the value, and name it after what it copies:

```svelte
<code>{projectId}</code>
<CopyButton value={projectId} label="Copy project ID" />
```

A function as `value` runs at click time, so a masked key can copy the full key:

```svelte
<code>{masked}</code>
<CopyButton value={() => apiKey} label="Copy API key" />
```

With `showLabel`:

```svelte
<code>{url}</code>
<CopyButton value={url} showLabel />

<CopyButton value={command} showLabel label="Copy command" />
```

On a sunken surface, pass `variant="ghost"`.

In a form, put it in the `end` of a read-only `Input`, as in the read-only value example of `Input`.

A long secret shown once, such as a new API key, goes in a `CodeBlock` with `wrap` and no `language`:

```svelte
<CodeBlock code={secret} wrap />
```

`onCopy` and `onError` report the result, for example to log it. The button shows the result on its own:

```svelte
<CopyButton
	value={token}
	label="Copy token"
	onCopy={() => track('token-copied')}
	onError={(error) => console.warn(error)}
/>
```

## Props

| Prop        | Type                                         | Default                                 | Notes                                                                             |
| ----------- | -------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------- |
| `value`     | `string \| (() => string)`                   |                                         | Required. The text to copy, or a function called on click                         |
| `label`     | `string`                                     | `'Copy'`                                | Accessible name, from the `copy` message. With `showLabel`, also the text at rest |
| `showLabel` | `boolean`                                    | `false`                                 | Shows `label` as text beside the icon                                             |
| `size`      | `'sm' \| 'md'`                               | `'sm'`                                  | As on `Button`                                                                    |
| `variant`   | `'primary' \| 'soft' \| 'ghost' \| 'danger'` | `'ghost'`, or `'soft'` with `showLabel` | As on `Button`                                                                    |
| `disabled`  | `boolean`                                    | `false`                                 |                                                                                   |
| `onCopy`    | `(text: string) => void`                     |                                         | Called with the copied text once the clipboard accepted it                        |
| `onError`   | `(error: unknown) => void`                   |                                         | Called when the copy fails, see below                                             |
| `class`     | `ClassValue`                                 |                                         | Goes to the button, after `palta-copy-button`                                     |
| `ref`       | `HTMLButtonElement`                          |                                         | Bindable                                                                          |

Renders a `Button` with `type="button"`, which gets the attributes it does not name, followed by a visually hidden live region. Without `showLabel` the `Button` is square and shows only an icon.

## Behavior

- A click writes the text with `navigator.clipboard.writeText`. Once the write succeeds, the copy icon turns into a check in `--palta-color-status-success` for 1.5 seconds.
- The copy fails when the clipboard API is missing, as on a page served over plain HTTP from a host other than `localhost`, when the browser rejects the write, or when the `value` function throws. The icon then turns into the danger status icon in `--palta-color-status-danger` for 1.5 seconds, and `onError` gets the error.
- With `showLabel` the text changes with the icon: the label at rest, the `copied` message ("Copied") after a copy, the `copyFailed` message ("Copy failed") after a failure. The text keeps the variant's color. The button is as wide as its widest content in every state.
- Another click restarts the 1.5 seconds. Unmounting the button clears the timer.

## Accessibility

The accessible name is `label` and stays the same through every state; with `showLabel` it is also the text the button shows at rest. The live region next to the button politely announces the `copied` message of `Config` ("Copied") after a copy and the `copyFailed` message ("Copy failed") after a failure, and empties when the icon returns to copy. The live region is positioned out of flow, so it takes no space beside the button.

## Styling hooks

- `data-slot="copy-button"` on the button and `data-slot="copy-button-status"` on the live region.
- `data-state` on the button: `copied` or `failed` while a result shows, absent otherwise.
- With `showLabel`, `data-slot="copy-button-content"` on each of the three spans inside the button, with `data-for` set to `idle`, `copied` or `failed`.
