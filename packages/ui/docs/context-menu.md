# ContextMenu

`ContextMenu` is the menu a right-click, a long press, or the keyboard's menu key opens over an area such as a table row, a file, or a message, with actions for the thing under the pointer. Its parts are `ContextMenu.Root`, `ContextMenu.Trigger`, and `ContextMenu.Content`, and the items of `DropdownMenu` under the same names: `ContextMenu.Item`, `ContextMenu.CheckboxItem`, `ContextMenu.RadioGroup`, `ContextMenu.RadioItem`, `ContextMenu.Label`, `ContextMenu.Separator`, `ContextMenu.Group`, `ContextMenu.Sub`, `ContextMenu.SubTrigger`, and `ContextMenu.SubContent`.

```js
import { Button, ContextMenu, DropdownMenu, ListRow, Message, Table } from '@paltaio/ui';
import { iconArchive, iconMore, iconPin } from '@paltaio/ui/icons';
```

Nothing on the page shows that a context menu is there, so put every action in it somewhere else too: a row's menu button, a toolbar, or a shortcut.

## Examples

A `Table.Row` as the area, through the `child` snippet, with a menu button that opens the same items:

```svelte
{#snippet items()}
	<ContextMenu.Item icon={iconPin} onSelect={pin}>Pin</ContextMenu.Item>
	<ContextMenu.Item icon={iconArchive} onSelect={archive}>Archive</ContextMenu.Item>
{/snippet}

<ContextMenu.Root>
	<ContextMenu.Trigger>
		{#snippet child({ props })}
			<Table.Row {...props}>
				<Table.Cell>web-01</Table.Cell>
				<Table.Cell actions>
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
						<DropdownMenu.Content align="end">{@render items()}</DropdownMenu.Content>
					</DropdownMenu.Root>
				</Table.Cell>
			</Table.Row>
		{/snippet}
	</ContextMenu.Trigger>
	<ContextMenu.Content aria-label="Actions for web-01">{@render items()}</ContextMenu.Content>
</ContextMenu.Root>
```

`props` go to any element, or to a component that spreads the attributes it does not take onto its element, as `Table.Row`, `ListRow` and `Message.Root` do: `<ListRow {...props} title="web-01" />`, `<Message.Root {...props}>`.

While its menu is open, the area has the hover fill and a 1px edge inside it, with 6px corners. An area with a fill or a radius of its own keeps it, and the edge shows on every area. The edge needs room around the area's content: a `ListRow` and the cells of a `Table.Row` pad theirs, and a `Message.Root` or a `<div>` area pads its own, adding a negative margin of the same size when its content should stay in line with what is around it. For a table row use a `Table.Row`, which draws the fill and the edge on its cells; engines differ on painting them on a plain `<tr>`. The lines above and below a `Table.Row` target are hidden, and a selected row keeps its selected fill and lit top; a selected `ListRow` does too.

The items, groups, and submenus are the `DropdownMenu` parts, and take the same props; see `DropdownMenu`.

Areas nest: a message inside a transcript opens the message's menu, and the space around the messages opens the transcript's. `finalFocus` sends focus to the reply field when the message menu closes:

```svelte
<ContextMenu.Root>
	<ContextMenu.Trigger>
		{#each messages as m (m.id)}
			<ContextMenu.Root finalFocus={() => replyField}>
				<ContextMenu.Trigger>
					{#snippet child({ props })}
						<Message.Root {...props}>...</Message.Root>
					{/snippet}
				</ContextMenu.Trigger>
				<ContextMenu.Content aria-label="Message actions">...</ContextMenu.Content>
			</ContextMenu.Root>
		{/each}
		<Input bind:ref={replyField} aria-label="Reply" />
	</ContextMenu.Trigger>
	<ContextMenu.Content aria-label="Transcript actions">...</ContextMenu.Content>
</ContextMenu.Root>
```

## ContextMenu.Root

Renders no element.

| Prop           | Type                                     | Default | Notes                                                                                                                                                                                                                            |
| -------------- | ---------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`         | `boolean`                                | `false` | Bindable. Reports whether the menu is open; setting it to `false` closes it. Only the area opens it, since it needs a point or element to open at                                                                                |
| `onOpenChange` | `(open: boolean) => void`                |         | Called when the area, an item, Escape, Tab, or a press outside opens or closes the menu                                                                                                                                          |
| `finalFocus`   | `() => HTMLElement \| null \| undefined` |         | Where focus goes when the menu closes with focus inside, other than by Tab or a press outside. Returning `null` or `undefined` focuses the element that had focus before the menu opened, or nothing when that was the page body |

## ContextMenu.Trigger

The area. Renders a `<div>`, or your own element through `child`. It takes no focus and has no role.

| Prop       | Type                   | Default | Notes                                                                               |
| ---------- | ---------------------- | ------- | ----------------------------------------------------------------------------------- |
| `disabled` | `boolean`              | `false` | The area opens nothing; a right-click or long press gets the browser's own behavior |
| `child`    | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused        |
| `ref`      | `HTMLElement`          |         | Bindable. The area element, with or without `child`                                 |

`props` holds `data-context-menu-area` (`""`, or `"disabled"` while disabled), `data-context-menu-open` while open, `data-state`, `data-touch-press`, and an attachment that adds the event listeners. The `<div>` also has `data-slot="context-menu-trigger"` and `data-disabled` when disabled.

## ContextMenu.Content

| Prop                              | Type                    | Default | Notes                                                   |
| --------------------------------- | ----------------------- | ------- | ------------------------------------------------------- |
| `aria-label` or `aria-labelledby` | `string`                |         | Required, one of the two. The name of the menu          |
| `duration`                        | `number`                |         | Milliseconds of the open and close animations           |
| `easing`                          | `string`                |         | CSS easing function of the open and close animations    |
| `to`                              | `HTMLElement \| string` |         | Element, or selector, the content renders at the end of |
| `ref`                             | `HTMLDivElement`        |         | Bindable                                                |

Renders a `<div role="menu">` while the menu is open or closing, and nothing while it is closed. Without `to`, the content renders at the end of the open `Dialog.Content` it is in, or else at the end of `document.body`. Opened by a pointer, its corner sits 2px from the point; opened from the keyboard, it sits below the focused element, aligned to its start. It flips and shifts to stay 8px inside the viewport, and scrolls inside when it is taller than the room it has. It is 160px to 336px wide. The duration, easing, exit animation, and look are those of `DropdownMenu.Content`.

## Behavior

- A right-click, or Control-click on macOS, on the area opens the menu at the pointer with focus on the menu. Where the browser opens context menus on the press, as on Linux and macOS, releasing the press over an item chooses it.
- A touch or pen press held still for 700ms opens the menu at the press point; the click that follows the release does nothing. A press that moves more than 8px opens nothing. While a touch or pen press is held the area selects no text, and on iOS it shows no link callout.
- Shift+F10 and the context menu key open the menu below the focused element in the area, with the first item focused.
- A right-click inside the open menu's area moves the menu to the new point. A right-click on the menu itself does nothing.
- A right-click in a text field (an `<input>` for text, search, email, URL, phone, password, or number), a `<textarea>`, or editable content inside the area shows the browser's menu, with cut, copy, paste, and spelling. So does a disabled area. A checkbox, a slider, or a button in the area opens the menu.
- In nested areas, the innermost one opens its menu. Opening closes any other open menu, a DropdownMenu open from a button in the area included.
- The keys, typeahead, submenus, and choosing an item work as in `DropdownMenu`.
- Escape and choosing an item close the menu and focus the element `finalFocus` returns, or else the element that had focus before the press or key that opened the menu, if it is still on the page. When the page body had focus, nothing is focused. Tab closes the menu and moves on from that element, or with no such element leaves focus on the page body.
- A left press or a tap outside the menu, on its area too, closes it and acts where it lands, and focus goes where the press puts it.
- While the menu is open, the wheel and touch scroll nothing outside the menus, neither the document nor a scroll container on the page; a menu taller than its room scrolls inside. Control with the wheel, and a pinch, still zoom.
- Inside a `Dialog`, Escape closes the menu and leaves the dialog open, and a press on the dialog's backdrop closes only the menu.

## Accessibility

The content has `role="menu"` and takes its name from `aria-label` or `aria-labelledby`. The area is not focusable and gets no role, so keyboard users reach its menu from a focusable element inside it, with Shift+F10 or the context menu key.

## Styling hooks

- Area: `data-context-menu-area`, `"disabled"` when disabled; `data-context-menu-open` while open; `data-state="open"` or `"closed"`; `data-touch-press` while a touch or pen press is held on it. The `<div>` adds `data-slot="context-menu-trigger"` and `data-disabled`.
- Open area: the fill `--palta-color-state-hover`, a `--palta-radius-md` radius, and `box-shadow: inset 0 0 0 1px var(--palta-context-menu-target-edge)`. Every area sets `--palta-context-menu-target-edge`, so a component's own rules can draw the edge. Forced colors drop the shadow, and a 1px `Highlight` outline inside the area's box takes the edge's place.
- Content: `data-slot="context-menu-content"`, `data-state`, and `data-side` and `data-align` with the corner it ends at. In forced colors it has a 1px `CanvasText` edge inside its box.
- Items, groups, labels, separators, and submenus have the `DropdownMenu` slots and look.
