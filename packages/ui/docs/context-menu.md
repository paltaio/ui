# ContextMenu

`ContextMenu` is the menu a right-click, a long press, or the keyboard's menu key opens over an area such as a table row, a file, or a message, with actions for the thing under the pointer. Its parts are `ContextMenu.Root`, `ContextMenu.Trigger`, and `ContextMenu.Content`, and the items of `DropdownMenu` under the same names: `ContextMenu.Item`, `ContextMenu.CheckboxItem`, `ContextMenu.RadioGroup`, `ContextMenu.RadioItem`, `ContextMenu.Label`, `ContextMenu.Separator`, `ContextMenu.Group`, `ContextMenu.Sub`, `ContextMenu.SubTrigger`, and `ContextMenu.SubContent`.

```js
import { Button, ContextMenu, DropdownMenu } from '@palta/ui';
import { iconArchive, iconMore, iconPin } from '@palta/ui/icons';
```

Nothing on the page shows that a context menu is there, so put every action in it somewhere else too: a row's menu button, a toolbar, or a shortcut.

## Examples

A table row as the area, through the `child` snippet, with a menu button that opens the same items:

```svelte
{#snippet items()}
	<ContextMenu.Item icon={iconPin} onSelect={pin}>Pin</ContextMenu.Item>
	<ContextMenu.Item icon={iconArchive} onSelect={archive}>Archive</ContextMenu.Item>
{/snippet}

<ContextMenu.Root>
	<ContextMenu.Trigger>
		{#snippet child({ props })}
			<tr {...props}>
				<td>web-01</td>
				<td>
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
				</td>
			</tr>
		{/snippet}
	</ContextMenu.Trigger>
	<ContextMenu.Content aria-label="Actions for web-01">{@render items()}</ContextMenu.Content>
</ContextMenu.Root>
```

The items, groups, and submenus are the `DropdownMenu` parts, and take the same props; see `DropdownMenu`.

Areas nest: a message inside a transcript opens the message's menu, and the space around the messages opens the transcript's. `finalFocus` sends focus to the reply field when the message menu closes:

```svelte
<ContextMenu.Root>
	<ContextMenu.Trigger>
		{#each messages as m (m.id)}
			<ContextMenu.Root finalFocus={() => replyField}>
				<ContextMenu.Trigger>
					<Message.Root>...</Message.Root>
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

`props` holds `data-slot`, `data-state`, `data-disabled`, `data-touch-press`, and an attachment that adds the event listeners.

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

- Area: `data-slot="context-menu-trigger"`, `data-state="open"` or `"closed"`, `data-disabled` when disabled, and `data-touch-press` while a touch or pen press is held on it.
- Content: `data-slot="context-menu-content"`, `data-state`, and `data-side` and `data-align` with the corner it ends at.
- Items, groups, labels, separators, and submenus have the `DropdownMenu` slots and look.
