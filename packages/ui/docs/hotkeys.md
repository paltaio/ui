# Hotkeys

Keyboard shortcuts that belong to a part of the page and fire only while that part is active. `hotkeyScope()` marks a region, `hotkey()` binds a shortcut in it, and one `keydown` listener on the page decides which shortcut a key press is for. `Kbd`, menu items and `aria-keyshortcuts` show the keys from the same definition.

```js
import { defineHotkey, hotkey, hotkeyScope, Kbd, matchesShortcut } from '@paltaio/ui';
```

## Examples

Define each shortcut once, as data, in a module of the app:

```ts
// keys.ts
import { defineHotkey } from '@paltaio/ui';

export const stop = defineHotkey({ id: 'session.stop', keys: 'escape', label: 'Stop the run' });
export const send = defineHotkey({ id: 'composer.send', keys: 'mod+enter', label: 'Send' });
export const devPanel = defineHotkey({ id: 'app.devPanel', keys: '`', label: 'Developer panel' });
```

A screen whose shortcuts work while focus is inside it. The handler returns `false` to let the key go on to the next shortcut; otherwise the keydown is prevented:

```svelte
<script lang="ts">
	import { Button, hotkey, hotkeyScope, Kbd, Tooltip } from '@paltaio/ui';
	import { stop } from './keys.js';

	const session = hotkeyScope();
	const stopping = hotkey(stop, () => {
		if (!running) return false;
		stopRun();
	});
</script>

<section {@attach session.attach}>
	<Tooltip.Root>
		<Tooltip.Trigger>
			{#snippet child({ props })}
				<Button {...props} aria-keyshortcuts={stopping.keyshortcuts} onclick={stopRun}>Stop</Button>
			{/snippet}
		</Tooltip.Trigger>
		<Tooltip.Content>Stop the run <Kbd hotkey={stop} /></Tooltip.Content>
	</Tooltip.Root>
</section>
```

A `hotkey()` called after `hotkeyScope()` in the same component binds in that scope, and so do the ones in its children. Without a scope around it, a binding goes in the document scope, which is active wherever focus is:

```svelte
<script lang="ts">
	import { hotkey } from '@paltaio/ui';
	import { devPanel } from './keys.js';

	hotkey(devPanel, () => (panelOpen = !panelOpen));
</script>
```

A region whose shortcuts work wherever focus is, such as the panel the app shows, is a `page` scope. `when` turns a scope or a binding off while it returns false; both are read at each keydown:

```ts
const panel = hotkeyScope({ activation: 'page', when: () => panelOpen });
hotkey(closePanel, () => (panelOpen = false), { when: () => !dirty });
```

Settings for every shortcut go on the app's root `Config`, from the user's own settings. A nested `Config` changes them for its subtree only:

```svelte
<Config
	hotkeys={{
		characterKeys: settings.characterKeys,
		remap: { 'composer.send': 'alt+enter', 'app.devPanel': false }
	}}
>
	...
</Config>
```

A terminal keeps the keys it sends to its program. For xterm.js, leave the app's palette shortcut alone in `attachCustomKeyEventHandler`, and the listener takes it; `palette.keys` is the keys in force, so a remap or the off switch reaches the terminal too:

```ts
const palette = hotkey(paletteKey, openPalette);
terminal.attachCustomKeyEventHandler((event) => !matchesShortcut(event, palette.keys));
```

A component that renders content of the app's, such as `children` or a snippet, creates its scope and bindings in a child component of its own that renders nothing, and attaches the scope from an effect. The app's bindings in that content then keep the app's scope:

```svelte
<!-- Shortcuts.svelte -->
<script lang="ts">
	import { hotkey, hotkeyScope } from '@paltaio/ui';

	let { element, onClose }: { element: HTMLElement | null; onClose: () => void } = $props();

	const scope = hotkeyScope();
	hotkey('escape', () => onClose());

	$effect(() => {
		if (element) return scope.attach(element);
	});
</script>
```

```svelte
<!-- Panel.svelte -->
<div bind:this={element}>
	<Shortcuts {element} {onClose} />
	{@render children?.()}
</div>
```

## Key syntax

A shortcut is modifiers and one key joined by `+`, in any case: `mod+enter`, `alt+shift+s`, `mod+arrowleft`, `escape`, `1`, `` ` ``, `?`.

- Modifiers: `mod`, `ctrl`, `meta`, `alt` and `shift`. `mod` is Command or Control. In a text field or an editing host it is the platform's key alone, Command on Apple platforms and Control elsewhere, so Control+A, E and K keep moving the caret in macOS text fields. `alt` is Option on Apple keyboards.
- The key is one character as the keyboard types it, or a name: `arrowdown`, `arrowleft`, `arrowright`, `arrowup`, `backspace`, `delete`, `end`, `enter`, `escape`, `home`, `insert`, `pagedown`, `pageup`, `tab`, `space`, `plus` (`+`) and `f1` to `f12`.
- A character other than a letter matches whatever Shift it takes: `?` is Shift+/ on a US layout, and `shift+/` is an error. A letter matches without Shift, and `shift+a` with it.
- A letter or digit also matches the key in its place when the layout types no ASCII letter or digit there, such as a Cyrillic layout or Option on macOS. A layout such as Dvorak matches by the letter it types.
- Modifiers match exactly: Ctrl+Shift+K is not `mod+k`. AltGr, which Windows reports as Control and Alt, never matches `ctrl` or `alt`.

On layouts where backtick is a dead key, such as Spanish, French or German, it types an accent and no `` ` `` shortcut fires; the user remaps it.

## Which shortcut takes a key

The listener runs after every key handler on an element and on `document`, and skips a keydown that one of them prevented: a menu's typeahead, a composer's Enter, a popover's Escape. It also skips the keys of an input method composition, lone modifiers and dead keys. Of the rest, it gives the key to:

1. Scopes that hold the focused element, innermost first. A `focus` scope is active only then.
2. `page` scopes that do not hold it, the one attached last first.
3. The document scope.

Inside a scope, the binding made last goes first. The first binding whose keys match fires; a handler that returns `false` passes the key on. While focus is in a modal dialog, only scopes inside that dialog take keys, and Escape that none takes closes the dialog. To bind a shortcut inside a dialog, put a scope on the dialog.

A key handler meant to take a key before shortcuts goes on an element or on `document`. A listener of the app's own on `window` runs before or after the shortcut listener depending on which was added first.

## Text fields

In an `<input>` that takes text, a `<textarea>` or a `<select>`, only shortcuts that hold Control or Command fire, and Escape and F1 to F12. In an editing host, such as a `contenteditable` element or a rich-text editor, only Escape and F-keys fire, so the editor keeps its own Control and Command keys. Plain characters, Shift or Alt with a character, Enter, Tab, Space, arrows and the like never fire in either. `inText: true` adds Control and Command shortcuts in editing hosts; `inText: false` keeps a binding out of both. On Apple platforms, Control with a letter does not count as holding Control.

## Character keys

A shortcut that is one character, with no modifier or with Shift only, is a character key shortcut. Under WCAG 2.1.4 the user must be able to turn it off or remap it to include a modifier, unless it works only while one control has focus. A scope on a screen or a panel is many controls, so its character keys need the setting: write the user's choice into `Config` as `hotkeys.characterKeys` and `hotkeys.remap`. `characterKeys: false` turns off every character key shortcut, in every scope. In development a character key bound in the document scope, a `page` scope, or a focus scope with more than one control warns once, at its first press, while no `Config` above it sets `characterKeys` or remaps it. A `Question`'s digits warn only with `active`; without it they work only while focus is in the Question.

No shortcut should be the only way to do something: each acts on a control on screen, which carries the binding's `keyshortcuts` as `aria-keyshortcuts`.

## defineHotkey

`defineHotkey(definition)` returns a frozen copy of the definition. In development it warns for keys it cannot read, for keys the browser keeps, such as Ctrl+W and Ctrl+T, for keys people rely on, such as Ctrl+C, and for Command keys Apple platforms keep, such as Command+1.

| Field   | Type     | Notes                                                    |
| ------- | -------- | -------------------------------------------------------- |
| `id`    | `string` | Unique in the app; the key of `remap`                    |
| `keys`  | `string` | The default keys                                         |
| `label` | `string` | What it does, for a list of shortcuts or a settings form |

A plain string in `hotkey()` is a shortcut with no id, which cannot be remapped. Use a definition for anything the user sees.

## hotkeyScope

`hotkeyScope(options?)` creates a scope and makes it the nearest one for the rest of the component and its children. Call it during component initialization. It returns `{ attach }`, an attachment for the region's element, also callable as `scope.attach(node)` from an effect, which returns its cleanup. The scope does nothing until it is attached.

| Option       | Type                | Default   | Notes                                                                 |
| ------------ | ------------------- | --------- | --------------------------------------------------------------------- |
| `activation` | `'focus' \| 'page'` | `'focus'` | `focus`: while focus is inside the element. `page`: wherever focus is |
| `when`       | `() => boolean`     |           | Active only while it returns true                                     |

An element in an iframe's document never activates its scope, and keys typed in an iframe stay there.

## hotkey

`hotkey(shortcut, handler, options?)` binds a definition or a string in the nearest scope for the life of the component, with the `Config` at that place. Call it during component initialization. It returns `{ keys, keyshortcuts }`: the keys in force, or `null` while the shortcut is off, and the same in `aria-keyshortcuts` syntax for the control the shortcut acts on, such as `Meta+Enter`.

| Option   | Type            | Default | Notes                                                                                                |
| -------- | --------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| `inText` | `boolean`       |         | `true` adds editing hosts, `false` keeps it out of text entirely                                     |
| `repeat` | `boolean`       | `false` | Fires again on the keydowns of a held key; without it they are prevented and reach no other shortcut |
| `when`   | `() => boolean` |         | Fires only while it returns true                                                                     |

`matchesShortcut(event, keys)` says whether a keydown matches the keys as the listener would, `false` when `keys` is `null`.

## Config

| `hotkeys` field | Type                              | Default | Notes                                                         |
| --------------- | --------------------------------- | ------- | ------------------------------------------------------------- |
| `characterKeys` | `boolean`                         | `true`  | `false` turns off every character key shortcut                |
| `remap`         | `Record<string, string \| false>` | `{}`    | New keys by definition id; `false` turns that shortcut off    |
| `platform`      | `'apple' \| 'other'`              |         | Which key `mod` is, in place of the one read from the browser |

Each field is merged over the parent `Config`, `remap` by id. A remap that cannot be read warns in development and keeps the default keys. Without `platform`, `navigator.platform` is read when a component that binds or shows a shortcut mounts; until then, and on the server, keys show as off Apple platforms, and `keyshortcuts` lists the Control and the Command form.

## Two copies

Two copies of `@paltaio/ui` on one page each listen on their own. A key fires in one of them at most, since the second skips a keydown the first prevented, but which one goes first follows the order their listeners were added, not the scopes. In development the second copy warns.
