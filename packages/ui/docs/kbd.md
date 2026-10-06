# Kbd

`Kbd` is a key cap: a `<kbd>` around the name of a key or a short combination, sized to sit in a line of body text or a tooltip.

```js
import { Kbd } from '@palta/ui';
```

```svelte
<Kbd>Esc</Kbd>
<Kbd>⌘K</Kbd>
<Kbd>Ctrl</Kbd>
<Kbd>Shift</Kbd>
<Kbd>P</Kbd>
<p>Press <Kbd>/</Kbd> to search.</p>
```

| Prop  | Type          | Default | Notes    |
| ----- | ------------- | ------- | -------- |
| `ref` | `HTMLElement` |         | Bindable |

The children are the key's text. For a combination, write it in one `Kbd` or put one `Kbd` per key with a space between them. The cap is 18px tall, fits a 20px line of body text without growing it, and is 16px tall inside a `Tooltip`. It uses the text font, not the code font.

When the keys are a control's shortcut, also set `aria-keyshortcuts` on that control, such as `aria-keyshortcuts="Control+K"`.

Styling hooks: `data-slot="kbd"`.
