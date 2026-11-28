# SortableList

`SortableList` is a vertical list the user reorders by dragging a row by its handle, by the keys on the handle, or through the app's own controls. It suits a queue of messages or the order of sections in settings. The app keeps the items; the list renders them and hands back a new array after each move. Its parts are `SortableList.Root` and `SortableList.Handle`.

```js
import { Button, DropdownMenu, SortableList, Textarea } from '@paltaio/ui';
import { iconChevup, iconDelete, iconDown } from '@paltaio/ui/icons';
```

## Examples

Bind `items`, give `key` a function that returns a string unique to each item, and name the list with `label` or `aria-labelledby`. The `item` snippet renders one row and gets the item and its context. Put a `SortableList.Handle` in it, with `label` set to the text that names the item:

```svelte
<script>
	let steps = $state([
		{ id: 'freeze', label: 'Freeze writes' },
		{ id: 'snapshot', label: 'Take a snapshot' },
		{ id: 'copy', label: 'Copy the snapshot' }
	]);
</script>

<SortableList.Root bind:items={steps} key={(step) => step.id} label="Migration steps">
	{#snippet item(step)}
		<SortableList.Handle label={step.label} />
		<span>{step.label}</span>
	{/snippet}
</SortableList.Root>
```

A reorder replaces `items` with a new array and leaves the old one as it was; the items in it are the same objects. Each row keeps its elements across reorders, so focus, text being typed, and the state of components in the row stay with the item.

`onReorder` reports each move made by the user, with the new array and the old and new index of the item. Setting `items` from the app does not call it:

```svelte
<SortableList.Root
	bind:items={sections}
	key={(section) => section.id}
	onReorder={(next, { from, to }) => save(next.map((section) => section.id))}
	aria-labelledby="sections-label"
>
	...
</SortableList.Root>
```

### Moving from your own controls

The context of the `item` snippet has `index`, the item's position from 0, `dragging`, true while the keys hold the item or a pointer drags it, and `move(to)`. `move` puts the item at the index `to`, kept within the list: it replaces `items`, calls `onReorder`, and announces the new position as a key move does. Move up and Move down buttons in each row:

```svelte
{#snippet item(section, { index, move })}
	<SortableList.Handle label={section.label} />
	<span>{section.label}</span>
	<Button
		size="sm"
		variant="ghost"
		icon={iconChevup}
		aria-label={`Move ${section.label} up`}
		disabled={index === 0}
		onclick={() => move(index - 1)}
	/>
	<Button
		size="sm"
		variant="ghost"
		icon={iconDown}
		aria-label={`Move ${section.label} down`}
		disabled={index === sections.length - 1}
		onclick={() => move(index + 1)}
	/>
{/snippet}
```

Or from a row menu:

```svelte
<DropdownMenu.Content align="end">
	<DropdownMenu.Item icon={iconChevup} disabled={index === 0} onSelect={() => move(0)}>
		Move to top
	</DropdownMenu.Item>
	<DropdownMenu.Item
		icon={iconDown}
		disabled={index === messages.length - 1}
		onSelect={() => move(messages.length - 1)}
	>
		Move to bottom
	</DropdownMenu.Item>
</DropdownMenu.Content>
```

A control in the row that has focus keeps it while its row moves, and a text field also keeps its selection.

### Editing and removing rows

Edit an item in place by binding a field to it, and remove it by assigning a new array, or with `splice` on a `$state` array. When a control in the removed row had focus, move focus to the handle of the row that takes its place:

```svelte
<script>
	import { tick } from 'svelte';

	let list = $state(null);

	async function remove(index) {
		messages.splice(index, 1);
		await tick();
		const handles = list?.querySelectorAll('[data-slot="sortable-list-handle"]') ?? [];
		handles[Math.min(index, handles.length - 1)]?.focus();
	}
</script>

<SortableList.Root
	bind:items={messages}
	bind:ref={list}
	key={(message) => String(message.id)}
	label="Queue"
>
	{#snippet item(message, { index })}
		<SortableList.Handle label={message.text} />
		<Textarea bind:value={message.text} rows={1} aria-label="Message text" />
		<Button
			size="sm"
			variant="ghost"
			icon={iconDelete}
			aria-label="Remove"
			onclick={() => remove(index)}
		/>
	{/snippet}
</SortableList.Root>
```

### In a scroll container

A drag near the top or bottom edge of the nearest element that scrolls, or of the page, scrolls it, faster the closer the pointer is to the edge. A `ScrollArea` with a height works:

```svelte
<ScrollArea style="block-size: 15rem" label="Migration steps" fade>
	<SortableList.Root bind:items={steps} key={(step) => step.id} label="Migration steps">
		...
	</SortableList.Root>
</ScrollArea>
```

### Disabled

`disabled` turns off the handles, the keys, dragging, and `move`:

```svelte
<SortableList.Root items={rules} key={(rule) => rule.id} label="Firewall rules" disabled>
	...
</SortableList.Root>
```

`disabled` on a `SortableList.Handle` keeps its row from being dragged by the handle or picked up with the keys; the other rows still move. The handle stays focusable, and `move` still moves the row. A queued message being edited:

```svelte
<SortableList.Handle label={message.text} disabled={editing === message.id} />
```

## SortableList.Root

| Prop              | Type                                                       | Default | Notes                                                               |
| ----------------- | ---------------------------------------------------------- | ------- | ------------------------------------------------------------------- |
| `items`           | `T[]`                                                      |         | Required. Bindable. Replaced with a new array on each reorder       |
| `key`             | `(item: T) => string`                                      |         | Required. A string unique to each item                              |
| `onReorder`       | `(items: T[], move: { from: number; to: number }) => void` |         | Called after the user moves an item, by a drag, the keys, or `move` |
| `item`            | `Snippet<[T, SortableListItemContext]>`                    |         | Required. One row, see Moving from your own controls                |
| `label`           | `string`                                                   |         | The accessible name. Set this or `aria-labelledby`                  |
| `aria-labelledby` | `string`                                                   |         | The id of the element that names the list                           |
| `disabled`        | `boolean`                                                  | `false` | Turns off every way of reordering                                   |
| `class`           | `ClassValue`                                               |         | Goes to the `<ul>`, after `palta-sortable-list`                     |
| `ref`             | `HTMLUListElement`                                         |         | Bindable                                                            |

Renders a `<ul role="list">` in the small text size, with one `<li>` per item, keyed by `key`, and other attributes on the `<ul>`. After it come a hidden element with the keyboard instructions and a visually hidden `role="status"` region for the announcements. A row is a flex row as tall as `--palta-row-h` or taller, with its children centered on the cross axis, a `--palta-space-2` gap between them, and the translucent control fill. Rows sit `--palta-space-1` apart.

## SortableList.Handle

| Prop       | Type                   | Default | Notes                                                                                                                                         |
| ---------- | ---------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`    | `string`               |         | Required. Names the handle, as "Reorder {label}", and the item in each announcement                                                           |
| `disabled` | `boolean`              | `false` | Keeps the row from being dragged by this handle or picked up with its keys. Sets `aria-disabled="true"` and `data-disabled`                   |
| `child`    | `Snippet<[{ props }]>` |         | Renders your own button; spread `props` onto it. Other attributes go unused, except `aria-describedby`, which is added after the instructions |
| `class`    | `ClassValue`           |         | Goes to the button, after `palta-sortable-list-handle`                                                                                        |
| `ref`      | `HTMLElement`          |         | Bindable. The handle element, with or without `child`                                                                                         |

Renders a `<button type="button">` with a grip icon, described by the keyboard instructions, and other attributes on it; an `aria-describedby` you pass is added after the instructions. Place it in the `item` snippet, once per row. Only the handle starts a drag. A touch on an enabled handle drags the row; on a disabled one it scrolls the page.

The grip is in the tertiary color, the secondary color while the row is hovered, has focus inside it, or is lifted, and the primary color while the handle is hovered, held, or dragged. A disabled handle's grip is in the disabled color, and GrayText in forced colors. In forced colors each row has a `CanvasText` edge, `GrayText` in a disabled list. A hovered handle that is not disabled has a `Highlight` line inside its box, and an EditableText at rest in a row draws no edge of its own. While the keys hold the item, the grip turns into up and down arrows. On a coarse pointer the handle is a square as tall as the row.

## Keyboard

With focus on a handle:

| Key            | Action                                                          |
| -------------- | --------------------------------------------------------------- |
| Space, Enter   | Picks the item up; while held, drops it where it shows          |
| Arrow Up, Down | Moves the held item one place, and stops at the ends            |
| Home, End      | Moves the held item to the top or the bottom                    |
| Escape         | Puts the held item back where it was picked up                  |
| Tab            | Drops the held item where it shows, and moves focus on as usual |

While the keys hold an item, the list shows it at its new place, and `items` and `onReorder` change only on the drop. Focus stays on the handle after each move and after the drop. Focus that leaves the handle, such as a click elsewhere, also drops the item.

## Pointer

A mouse, touch, or pen press on the handle that moves 3 pixels up or down starts a drag. The row lifts and follows the pointer up and down, kept within the list; the rows it passes slide out of its way, and the place it leaves shows as a recessed slot where it will land. Releasing drops it there, and it settles into the slot. Escape, a cancelled pointer, or leaving the window puts it back. A click on the handle without moving changes nothing.

A lifted row takes the overlay fill with a light sheen and `--palta-shadow-lifted`, and the popover shadow while a pointer drags it. It keeps its size. A moved row slides from where it showed to its new place over `--palta-sortable-list-time`, and the rows a drag passes slide over `--palta-sortable-list-slide`. Under reduced motion, rows change place at once.

## Announcements

The status region announces each step, with the handle's `label` and positions counted from 1. The texts come from the `messages` of `Config`:

| Message               | Default                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `reorderItem`         | `Reorder {item}`                                                                                                               |
| `reorderInstructions` | `Press Space or Enter to pick up. Move with the arrow keys, Home, and End. Press Space or Enter to drop, or Escape to cancel.` |
| `reorderPickedUp`     | `{item} picked up at position {position} of {count}.`                                                                          |
| `reorderMoved`        | `{item} moved to position {position} of {count}.`                                                                              |
| `reorderDropped`      | `{item} dropped at position {position} of {count}.`                                                                            |
| `reorderCanceled`     | `Move canceled. {item} is back at position {position} of {count}.`                                                             |

A drag announces the pickup, each new slot, and the drop or cancel; `move` announces the new position.

## Accessibility

The list is a native list, so screen readers announce its name, its length, and the position of each row. Each handle is a button named after its item and described by the instructions. A drag needs a single-pointer alternative: give rows Move up and Move down buttons, or a row menu with Move to top and Move to bottom, that call `move`. A button in a row needs an `aria-label` that names the row.

## Styling hooks

- `data-slot` on each part: `sortable-list`, `sortable-list-item` (each `<li>`), `sortable-list-handle`, `sortable-list-instructions`, and `sortable-list-status`.
- Root: `data-dragging` while a pointer drags a row, and `data-disabled`.
- Items: `data-lifted` while held, dragged, or settling after a drop, and `data-dragging` while a pointer drags it.
- Handles: `data-state="dragging"` while held or dragged, `data-disabled` while the root or the handle is disabled, and `data-sortable-list-handle` on every handle, a `child` element too, which sets `touch-action: none` unless `data-disabled` is set.
- `--palta-sortable-list-time` sets how long a moved row takes to settle, `--palta-duration-moderate` by default, and `--palta-sortable-list-slide` how long the rows a drag passes take to slide, `--palta-duration-quick` by default. Set them on the root.
