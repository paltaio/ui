# DropdownMenu

`DropdownMenu` opens a list of actions or options from a button, such as the actions of a row or the columns a table shows. Its parts are `DropdownMenu.Root`, `DropdownMenu.Trigger`, `DropdownMenu.Content`, `DropdownMenu.Item`, `DropdownMenu.CheckboxItem`, `DropdownMenu.RadioGroup`, `DropdownMenu.RadioItem`, `DropdownMenu.Label`, `DropdownMenu.Separator`, `DropdownMenu.Group`, `DropdownMenu.Sub`, `DropdownMenu.SubTrigger`, and `DropdownMenu.SubContent`.

```js
import { AlertDialog, Button, DropdownMenu, Sidebar } from '@paltaio/ui';
import { iconDelete, iconMore, iconMove, iconPin, iconRename, iconServer } from '@paltaio/ui/icons';
```

## Examples

`DropdownMenu.Trigger` renders a `<button>`. To open the menu from a `Button`, render it from the `child` snippet and spread `props` onto it:

```svelte
<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				size="sm"
				variant="ghost"
				icon={iconMore}
				aria-label="Actions for web-01"
			/>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end">
		<DropdownMenu.Item icon={iconPin} onSelect={pin}>Pin</DropdownMenu.Item>
		<DropdownMenu.Item icon={iconRename} shortcut="F2" onSelect={rename}>
			Rename...
		</DropdownMenu.Item>
		<DropdownMenu.Separator />
		<DropdownMenu.Item icon={iconDelete} variant="danger" onSelect={() => (deleteOpen = true)}>
			Delete...
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
```

An item that opens a dialog sets the dialog's `open` from `onSelect`. The menu gives focus back to its trigger before the dialog opens, so the dialog returns focus to the trigger when it closes:

```svelte
<AlertDialog.Root bind:open={deleteOpen}>
	<AlertDialog.Content>...</AlertDialog.Content>
</AlertDialog.Root>
```

Checkbox items, with a label that names the group. `event.preventDefault()` in `onSelect` keeps the menu open, so several columns can change at once:

```svelte
<DropdownMenu.Content>
	<DropdownMenu.Group>
		<DropdownMenu.Label>Show columns</DropdownMenu.Label>
		<DropdownMenu.CheckboxItem
			bind:checked={shown.region}
			onSelect={(event) => event.preventDefault()}
		>
			Region
		</DropdownMenu.CheckboxItem>
		<DropdownMenu.CheckboxItem
			bind:checked={shown.status}
			onSelect={(event) => event.preventDefault()}
		>
			Status
		</DropdownMenu.CheckboxItem>
	</DropdownMenu.Group>
</DropdownMenu.Content>
```

Radio items for one choice out of several:

```svelte
<DropdownMenu.RadioGroup bind:value={sort}>
	<DropdownMenu.Label>Sort by</DropdownMenu.Label>
	<DropdownMenu.RadioItem value="name">Name</DropdownMenu.RadioItem>
	<DropdownMenu.RadioItem value="status">Status</DropdownMenu.RadioItem>
</DropdownMenu.RadioGroup>
```

A submenu:

```svelte
<DropdownMenu.Sub>
	<DropdownMenu.SubTrigger icon={iconMove}>Move to group</DropdownMenu.SubTrigger>
	<DropdownMenu.SubContent>
		<DropdownMenu.Item onSelect={() => move('storefront')}>storefront</DropdownMenu.Item>
		<DropdownMenu.Item onSelect={() => move('billing-api')}>billing-api</DropdownMenu.Item>
	</DropdownMenu.SubContent>
</DropdownMenu.Sub>
```

The action of a sidebar row, which stays shown while its menu is open:

```svelte
<Sidebar.Item>
	<Sidebar.Button href="/hosts/web-01" icon={iconServer}>web-01</Sidebar.Button>
	<Sidebar.Action>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						size="sm"
						variant="ghost"
						icon={iconMore}
						aria-label="More for web-01"
					/>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content>...</DropdownMenu.Content>
		</DropdownMenu.Root>
	</Sidebar.Action>
</Sidebar.Item>
```

Open state you control, and a different timing for one menu:

```svelte
<script>
	let open = $state(false);
	let opened = $state(0);

	function count(value) {
		if (value) opened += 1;
	}
</script>

<DropdownMenu.Root bind:open onOpenChange={count}>
	<DropdownMenu.Trigger>...</DropdownMenu.Trigger>
	<DropdownMenu.Content duration={240} easing="linear">...</DropdownMenu.Content>
</DropdownMenu.Root>
```

## DropdownMenu.Root

Renders no element.

| Prop           | Type                                     | Default | Notes                                                                                                                                              |
| -------------- | ---------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`         | `boolean`                                | `false` | Bindable                                                                                                                                           |
| `onOpenChange` | `(open: boolean) => void`                |         | Called when the trigger, an item, Escape, Tab, or a press outside opens or closes the menu                                                         |
| `finalFocus`   | `() => HTMLElement \| null \| undefined` |         | Where focus goes when the menu closes with focus inside, other than by Tab or a press outside. Returning `null` or `undefined` focuses the trigger |

Methods, through `bind:this`:

| Method        | Notes                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| `show(focus)` | Opens the menu with focus on its first item (`'first'`), its last item (`'last'`), or the menu (`'content'`) |

## DropdownMenu.Trigger

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

`props` holds `id`, `aria-haspopup`, `aria-expanded`, `aria-controls`, `data-state`, and an attachment that adds the event listeners. Spread it onto a `<button>`, or a component that renders one, so Enter and Space work. A disabled or loading `Button` opens nothing.

## DropdownMenu.Content

| Prop         | Type                                     | Default    | Notes                                                   |
| ------------ | ---------------------------------------- | ---------- | ------------------------------------------------------- |
| `side`       | `'top' \| 'right' \| 'bottom' \| 'left'` | `'bottom'` | Flips to the opposite side when there is no room        |
| `align`      | `'start' \| 'center' \| 'end'`           | `'start'`  | Alignment along the side                                |
| `sideOffset` | `number`                                 | `4`        | Distance from the trigger in pixels                     |
| `duration`   | `number`                                 |            | Milliseconds of the open and close animations           |
| `easing`     | `string`                                 |            | CSS easing function of the open and close animations    |
| `to`         | `HTMLElement \| string`                  |            | Element, or selector, the content renders at the end of |
| `ref`        | `HTMLDivElement`                         |            | Bindable                                                |

Renders a `<div role="menu">` while the menu is open or closing, and nothing while it is closed. Without `to`, the content renders at the end of the open `Dialog.Content` it is in, so it shows above the dialog's backdrop, or else at the end of `document.body`. Content rendered into `document.body` takes the theme, font, and direction of the page; set `to` to an element inside a `data-theme` or `dir` subtree to keep that subtree's. `start` and `end` follow the direction set on `Config`.

The content stays 8px inside the viewport and never covers its trigger: it flips to the opposite side when its own side has no room, shifts along its side, and scrolls inside when it is taller than the room it has. It is at least 160px wide, or as wide as the trigger, and at most 336px.

Without `duration` and `easing` the menu opens over `--palta-duration-menu` with `--palta-ease-enter` and closes over `--palta-duration-fast` with `--palta-ease-standard`. Set, each applies to opening and closing. Closing content runs the empty `palta-list-exit` animation for as long as it closes, and leaves the DOM when it ends. An `animation` set on the content replaces it, and closed content then stays in the DOM: on `[data-state='closed']`, add `palta-list-exit` to your list with the closing duration, as in `animation: my-exit 150ms, palta-list-exit 150ms`.

## DropdownMenu.Item

| Prop       | Type                                     | Default     | Notes                                                                           |
| ---------- | ---------------------------------------- | ----------- | ------------------------------------------------------------------------------- |
| `onSelect` | `(event: Event) => void`                 |             | Called when the item is chosen. `event.preventDefault()` keeps it open          |
| `disabled` | `boolean`                                | `false`     | Shown, but skipped by focus and never chosen                                    |
| `variant`  | `'default' \| 'danger'`                  | `'default'` | `danger` for an action that deletes or cannot be undone                         |
| `icon`     | icon data                                |             | Shown before the label                                                          |
| `shortcut` | `string \| string[] \| HotkeyDefinition` |             | Key names shown at the end, each as a `Kbd`, or a hotkey definition             |
| `href`     | `string`                                 |             | While the item is enabled, renders an `<a>`, which follows the link when chosen |
| `ref`      | `HTMLElement`                            |             | Bindable                                                                        |

Renders a `<div role="menuitem">`, or an `<a role="menuitem">` when `href` is set and the item is enabled. Choosing it calls `onSelect`, then closes the menu and moves focus to the trigger, or to the element `finalFocus` returns, unless `onSelect` called `event.preventDefault()`. An item that opens a dialog can take `aria-haspopup="dialog"`. With `href`, the item also takes the attributes of a link, such as `download`, `target` and `rel`. A disabled item with `href` renders the `<div>`, with none of the link's attributes.

The shortcut is hidden from assistive technology, so the item's name is its label. With a hotkey definition the item shows the keys in force after the `Config` settings, nothing while the shortcut is off, and sets `aria-keyshortcuts` itself. With key names, put `aria-keyshortcuts` on the item for a shortcut that works, such as `aria-keyshortcuts="F2"`. The menu binds nothing: its items exist only while it is open, so bind the same definition with `hotkey()` where the action lives.

```svelte
<script lang="ts">
	import { defineHotkey, DropdownMenu, hotkey } from '@paltaio/ui';

	const renameKey = defineHotkey({ id: 'host.rename', keys: 'mod+e', label: 'Rename' });
	hotkey(renameKey, rename);
</script>

<DropdownMenu.Item shortcut={renameKey} onSelect={rename}>Rename</DropdownMenu.Item>
```

## DropdownMenu.CheckboxItem

| Prop       | Type                                     | Default | Notes                                                                        |
| ---------- | ---------------------------------------- | ------- | ---------------------------------------------------------------------------- |
| `checked`  | `boolean`                                | `false` | Bindable                                                                     |
| `onSelect` | `(event: Event) => void`                 |         | Called after `checked` changes. `event.preventDefault()` keeps the menu open |
| `disabled` | `boolean`                                | `false` |                                                                              |
| `shortcut` | `string \| string[] \| HotkeyDefinition` |         |                                                                              |

Renders a `<div role="menuitemcheckbox">` with `aria-checked` and a check mark while checked. Choosing it toggles `checked` and closes the menu; Space toggles it and keeps the menu open.

## DropdownMenu.RadioGroup and DropdownMenu.RadioItem

| Part         | Prop       | Type                     | Default | Notes                                                                    |
| ------------ | ---------- | ------------------------ | ------- | ------------------------------------------------------------------------ |
| `RadioGroup` | `value`    | `string`                 | `''`    | Bindable. The value of the checked item                                  |
| `RadioItem`  | `value`    | `string`                 |         | Required                                                                 |
| `RadioItem`  | `onSelect` | `(event: Event) => void` |         | Called after the item is checked. `event.preventDefault()` keeps it open |
| `RadioItem`  | `disabled` | `boolean`                | `false` |                                                                          |

The group renders a `<div role="group">`, and each item a `<div role="menuitemradio">` with `aria-checked` and a dot while checked. Choosing an item checks it and closes the menu; Space checks it and keeps the menu open.

## DropdownMenu.Label, DropdownMenu.Group, and DropdownMenu.Separator

`DropdownMenu.Group` renders a `<div role="group">` around items that belong together. `DropdownMenu.Label` renders a `<div>` with a heading for the items after it; inside a `Group` or `RadioGroup` it names the group through `aria-labelledby`. `DropdownMenu.Separator` renders a `<div role="separator">`. Focus skips labels and separators.

## DropdownMenu.Sub, DropdownMenu.SubTrigger, and DropdownMenu.SubContent

`DropdownMenu.Sub` holds one submenu and renders no element. `DropdownMenu.SubTrigger` is its item in the menu around it: a `<div role="menuitem">` with `aria-haspopup="menu"`, `aria-expanded`, a chevron, and an optional `icon` and `disabled`. `DropdownMenu.SubContent` is the submenu, a `<div role="menu">` at the inline end of the trigger, or the other side when there is no room, and over the menu around it when neither side has room, with its first item level with the trigger. It renders where the menu around it renders.

| Prop         | Type     | Default | Notes                                         |
| ------------ | -------- | ------- | --------------------------------------------- |
| `sideOffset` | `number` | `6`     | Distance from the trigger in pixels           |
| `duration`   | `number` |         | Milliseconds of the open and close animations |
| `easing`     | `string` |         | CSS easing function of the animations         |

## Behavior

- Enter, Space, and ArrowDown on the trigger open the menu with the first item focused; ArrowUp opens it with the last item focused. A mouse or pen press opens it with focus on the menu itself, and a tap opens it on its click. A mouse or pen press on the trigger of the open menu closes it, and focus goes to the element `finalFocus` returns when there is one.
- A press on the trigger that drags onto an item and is released there chooses the item. Releasing the press that opened the menu anywhere else chooses nothing.
- Arrow keys move focus through the items and wrap at the ends; Home, End, Page Up, and Page Down move to the first and last items. Disabled items are skipped. Typing letters moves focus to the next item whose label starts with them; the letters add up for half a second.
- The pointer over an item focuses it, so the keyboard goes on from there.
- Escape closes the menu and returns focus to the trigger, or to the element `finalFocus` returns; in a submenu it closes only the submenu and returns focus to its trigger. Tab closes every menu, and focus moves to the next field after the trigger, or the one before with Shift+Tab.
- A press outside the trigger and the menus closes them, and focus goes where the press puts it. A press that starts inside a menu and ends outside does not close it.
- The arrow key toward the inline end, Enter, Space, a click, and the pointer resting on a submenu trigger open its submenu; the arrow key back closes it. In a right-to-left `Config` the arrow keys swap.
- While the pointer moves from a submenu trigger toward its open submenu, the items it crosses do not take focus, so the submenu stays open. Moving away from the submenu, or resting on the way for 300ms, gives focus to the item under the pointer, which closes the submenu.
- Inside a `Dialog`, Escape closes the menu and leaves the dialog open.
- The page keeps scrolling while the menu is open, and the menu follows its trigger.
- Opening fades the menu in and grows it a little out of the trigger's side; closing reverses it, faster. Closing while it opens, or opening while it closes, turns around from where it is. While closing the menu takes no presses or focus. Under reduced motion both are instant, also with `duration` set.

## Accessibility

The trigger has `aria-haspopup="menu"` and `aria-expanded`, and `aria-controls` points at the content while it is in the DOM. The content has `role="menu"` and is named by the trigger through `aria-labelledby`, so an icon-only trigger needs an `aria-label`. An `aria-label` or `aria-labelledby` on the content names it in place of the trigger. Items take focus themselves; none is in the page's tab order.

Label an item that opens a dialog or another step with a trailing `...`, such as "Delete...", and keep labels short and specific.

## Styling hooks

- Trigger: `data-state="open"` or `"closed"`; the default `<button>` has `data-slot="dropdown-menu-trigger"`. The default button has no look of its own: no margin, padding, border, or fill, and the font and color of its parent. Disabled, its text is `--palta-color-content-disabled`.
- Content and submenu: `data-slot="dropdown-menu-content"` or `"dropdown-menu-sub-content"`, `data-state`, and `data-side` and `data-align` with the placement after flipping. They are on `--palta-color-surface-overlay` with `--palta-shadow-popover` and `--palta-radius-lg`, and stack at `--palta-layer-popover`. In forced colors each has a 1px `CanvasText` edge inside its box.
- Items: `data-slot="dropdown-menu-item"`, `"dropdown-menu-checkbox-item"`, `"dropdown-menu-radio-item"`, or `"dropdown-menu-sub-trigger"`, with `data-variant`, `data-disabled`, and `data-state` (`checked` or `unchecked` on checkbox and radio items, `open` or `closed` on a submenu trigger). The focused item, and a submenu trigger with its submenu open, are highlighted with `--palta-color-state-selected`. The label, shortcut, and indicator inside have `data-slot="dropdown-menu-item-label"`, `"dropdown-menu-shortcut"`, and `"dropdown-menu-indicator"`.
- Label, group, radio group, and separator: `data-slot="dropdown-menu-label"`, `"dropdown-menu-group"`, `"dropdown-menu-radio-group"`, and `"dropdown-menu-separator"`.
- On a coarse pointer, items are as tall as `--palta-row-h`.
