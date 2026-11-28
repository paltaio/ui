# Kbd

`Kbd` is a key cap: a `<kbd>` around the name of a key or a short combination, sized to sit in a line of body text or a tooltip.

```js
import { Kbd } from '@paltaio/ui';
```

```svelte
<Kbd>Esc</Kbd>
<Kbd>⌘K</Kbd>
<Kbd>Ctrl</Kbd>
<Kbd>Shift</Kbd>
<Kbd>P</Kbd>
<p>Press <Kbd>/</Kbd> to search.</p>
```

| Prop     | Type                         | Default | Notes                                                     |
| -------- | ---------------------------- | ------- | --------------------------------------------------------- |
| `hotkey` | `HotkeyDefinition \| string` |         | Shows the keys of this shortcut, in place of the children |
| `ref`    | `HTMLElement`                |         | Bindable                                                  |

The children are the key's text. For a combination, write it in one `Kbd` or put one `Kbd` per key with a space between them. The cap is 18px tall, fits a 20px line of body text without growing it, and is 16px tall inside a `Tooltip`. It uses the text font, not the code font.

When the keys are a control's shortcut, also set `aria-keyshortcuts` on that control, such as `aria-keyshortcuts="Control+K"`.

With `hotkey`, `Kbd` shows the keys of a [hotkey](hotkeys.md) definition, or of a keys string such as `'mod+k'`, in force at its place: after `remap` (definitions only) and `characterKeys` in `Config`, for the platform. It renders nothing while the shortcut is off. The markup is one `<kbd>` holding a `<kbd>` per cap. On Apple platforms the keys are one cap of symbols, modifiers first in the order Control, Option, Shift, Command (`⇧⌘K`); elsewhere each key is its own cap, in the order Ctrl, Alt, Shift, Meta, then the key. Key names come from the `key*` messages of `Config`, such as `keyControl` ("Ctrl"). A cap whose whole text is one mark at the top of the line, such as `` ` `` or `'`, draws the mark larger, at the middle of the cap.

```svelte
<script lang="ts">
	import { defineHotkey, Kbd } from '@paltaio/ui';

	const search = defineHotkey({ id: 'files.search', keys: 'mod+k', label: 'Search files' });
</script>

<Kbd hotkey={search} />
```

In forced colors each cap has an edge in its text color: `CanvasText`, or `HighlightText` in a highlighted menu item.

Styling hooks: `data-slot="kbd"`; with `hotkey`, `data-slot="kbd-key"` on each cap.
