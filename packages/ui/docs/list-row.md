# ListRow

`ListRow` is a row that names one thing: a leading icon, status or picture, a title, an optional second line, and a time or an unread count at the end, with optional actions over its end. `ListRowContent` is the same parts without the row, for hosts that own the link or button themselves, such as `Sidebar.Button` and a `Tree.Item` row. `ListRowList` holds rows as one Tab stop with arrow keys.

```js
import {
	Avatar,
	Button,
	DropdownMenu,
	ListRow,
	ListRowList,
	Switch,
	Time,
	defineHotkey,
	hotkey,
	hotkeyScope
} from '@paltaio/ui';
import { iconMore } from '@paltaio/ui/icons';
```

## Examples

`href` makes the row a link and `onSelect` a button. A time goes in the `meta` snippet as a `Time`, which reads against the `now` of `Config`:

```svelte
<ul class="sessions" role="list">
	<ListRow
		element="li"
		href="/s/41"
		title="Fix the tooltip gap"
		description="web"
		status="warning"
		statusLabel="Waiting for you"
		unread={3}
		selected={id === '41'}
	>
		{#snippet meta()}<Time value={updatedAt} relative exact={false} />{/snippet}
		{#snippet actions()}
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							icon={iconMore}
							aria-label="Actions for Fix the tooltip gap"
						/>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">...</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/snippet}
	</ListRow>
</ul>
```

A row with neither `href` nor `onSelect` is plain, goes outside a `ListRowList`, and holds its own controls in `end`:

```svelte
<ListRow title="Notify me" description="When a session waits on you.">
	{#snippet end()}<Switch bind:checked={notify} aria-label="Notify me" />{/snippet}
</ListRow>
```

A setting in a card is a [`Card.Row`](card.md).

A `ListRowList` is one Tab stop. Bind J and K through `hotkey()` in a scope that is active while focus is in the list:

```svelte
<script lang="ts">
	const nextRow = defineHotkey({ id: 'list.next', keys: 'j', label: 'Next row' });
	const previousRow = defineHotkey({ id: 'list.previous', keys: 'k', label: 'Previous row' });

	let list: ReturnType<typeof ListRowList> | undefined = $state();
	const scope = hotkeyScope({ activation: 'focus' });
	hotkey(nextRow, () => list?.focusNext());
	hotkey(previousRow, () => list?.focusPrevious());
</script>

<ListRowList bind:this={list} label="Sessions" {@attach scope.attach}>
	{#each sessions as session (session.id)}
		<ListRow href={`/s/${session.id}`} title={session.title} selected={session.id === id} />
	{/each}
</ListRowList>
```

With `activation: 'page'`, J and K move into the list from anywhere on the page.

In a sidebar, a `Sidebar.Button` holds a `ListRowContent` with `size="sm"` as its label; see [Sidebar](sidebar.md) for the example.

## Pictures

`thumbnail` holds a picture before the title, such as a screenshot or an `Avatar`, in a box that keeps its size whatever the snippet renders. Set the size once on the list, so its titles start at one place:

```svelte
<ListRowList label="Screens" class="screens">
	{#each screens as screen (screen.id)}
		<ListRow href={`/screens/${screen.id}`} title={screen.name} description={screen.device}>
			{#snippet thumbnail()}
				{#if screen.picture}
					<img
						src={screen.picture}
						alt=""
						onload={(event) => (event.currentTarget.hidden = false)}
						onerror={(event) => (event.currentTarget.hidden = true)}
					/>
				{/if}
			{/snippet}
		</ListRow>
	{/each}
</ListRowList>

<style>
	:global(.screens) {
		--palta-list-row-thumbnail-width: 54px;
		--palta-list-row-thumbnail-height: 34px;
	}
</style>
```

An `img`, `video` or `canvas` directly in the snippet fills the box and is cropped to it. Give a tall picture in a wide box `object-fit: contain` to show all of it. The row does not watch the picture: hide one that fails, as here, or the browser draws its broken image in the box. An `Avatar` does that itself.

An `Avatar` keeps its own shape and edge, and the box draws nothing around it. The default box fits `size="lg"`, and `size="md"` in a small row:

```svelte
<ListRow href="/chats/7" title="Ana Torres" description="See you at nine" unread={3}>
	{#snippet thumbnail()}<Avatar name="Ana Torres" src={photo} size="lg" decorative />{/snippet}
</ListRow>
```

- A row takes `thumbnail`, or `icon` and `status`, never both. Say the state of a row with a picture in `description`, `meta` or a `Badge` in `end`.
- Use pictures for all rows of a list or for none, since titles start after them.
- The box is hidden from assistive technology and holds no controls.
- In a `Sidebar.Button`, use `icon`: a sidebar collapsed to icons has room for an icon only.

## ListRowContent

Renders a `<span>` grid, and every part inside it is a `<span>`, so it is valid inside a link or a button. Attributes it does not name go to the root.

| Prop          | Type                   | Default | Notes                                                                                         |
| ------------- | ---------------------- | ------- | --------------------------------------------------------------------------------------------- |
| `title`       | `string \| Snippet`    |         | Required. A snippet can mark search matches with `<mark>`                                     |
| `description` | `string \| Snippet`    |         | The second line                                                                               |
| `icon`        | icon data or `Snippet` |         | Decorative. A snippet holds an avatar or project mark up to 20px square. Not with `thumbnail` |
| `thumbnail`   | `Snippet`              |         | Decorative. A picture up to 64 by 48px. Not with `icon` or `status`                           |
| `status`      | badge tone             |         | The status icon in the start column, in the status color. `icon` replaces the icon            |
| `statusLabel` | `string`               |         | Required with `status`: the status in words, such as "Failed"                                 |
| `meta`        | `string \| Snippet`    |         | Short text at the end of the title line, such as a `Time`                                     |
| `unread`      | `boolean \| number`    | `false` | `true` shows a dot, a number above 0 its count, "99+" above 99. 0 shows nothing               |
| `end`         | `Snippet`              |         | Content beside both lines, such as a `Switch`, a `Button` or a `Badge`                        |
| `wrap`        | `boolean`              | `false` | Wraps the title and the second line instead of ending them in an ellipsis                     |
| `size`        | `'sm' \| 'md'`         | `'md'`  | `sm` is the sidebar size: small title, caption second line and meta                           |
| `ref`         | `HTMLSpanElement`      |         | Bindable                                                                                      |

Snippets in `title`, `description` and `meta` may hold text-level content such as `<time>` and `<mark>`, never links, buttons or other controls. Controls in `end` belong only in a plain `ListRow`, which is not a link or a button.

## ListRow

Renders a `<div>`, or an `<li>` inside a `ListRowList` or with `element="li"`. It holds the link or button, which fills the row, and the actions after it. Every `ListRowContent` prop is passed through. Attributes it does not name go to the root.

| Prop        | Type                   | Default  | Notes                                                                               |
| ----------- | ---------------------- | -------- | ----------------------------------------------------------------------------------- |
| `href`      | `string`               |          | The row is an `<a href>`                                                            |
| `onSelect`  | `() => void`           |          | The row is a `<button type="button">`. Not with `href`                              |
| `selected`  | `boolean`              | `false`  | `aria-current` on the link or button, or on a plain row                             |
| `current`   | `'page' \| 'location'` | `'page'` | The `aria-current` value of a selected link. A button or plain row gets `"true"`    |
| `disabled`  | `boolean`              | `false`  | A link drops its `href`, a button does not call `onSelect`. The actions stay usable |
| `actions`   | `Snippet`              |          | Small ghost `Button`s or a `DropdownMenu` trigger, over the end of the row          |
| `element`   | `'div' \| 'li'`        |          | Defaults to `'li'` in a `ListRowList`, else `'div'`                                 |
| `ref`       | `HTMLElement`          |          | Bindable, the row                                                                   |
| `targetRef` | `HTMLElement`          |          | Bindable, the link or button                                                        |

A disabled link has `role="link"` and `aria-disabled="true"`. Outside a `ListRowList` it leaves the tab order and a disabled button is `disabled`. Inside one, both still take focus, as the list's rows do, and a button has `aria-disabled="true"` in place of `disabled`.

The actions show while the pointer is over the row, while anything in the row has focus, and while a menu opened from them is open; on screens without hover they always show, and the row keeps room for them. Each control's name names the row, such as "Actions for Fix the tooltip gap". A press on an action never reaches the link or button.

A row can also be the area of a `ContextMenu`, through its trigger's `child`: `<ListRow {...props} ...>`. While that menu is open the row has the hover fill and a 1px edge; a selected row keeps its selected fill and lit top. See [ContextMenu](context-menu.md).

In development, a row with neither `href` nor `onSelect` inside a `ListRowList` logs a warning: the list holds rows with a link or a button, and plain rows go outside it.

## ListRowList

Renders a `<ul role="list">` of `ListRow`s. Attributes it does not name go to the `<ul>`.

| Prop    | Type               | Default | Notes                                                       |
| ------- | ------------------ | ------- | ----------------------------------------------------------- |
| `label` | `string`           |         | The list's name. An `aria-labelledby` attribute replaces it |
| `ref`   | `HTMLUListElement` |         | Bindable                                                    |

Through `bind:this`, `focusNext()` and `focusPrevious()` focus the row after or before the list's Tab stop row, and `focusFirst()` and `focusLast()` the first or last row. Called while focus is outside the list, they move it in. At the ends they do nothing.

## Keyboard and pointer

In a `ListRowList`, with focus on a row's link or button:

| Key       | Does                                                        |
| --------- | ----------------------------------------------------------- |
| Tab       | To this row's actions, then out of the list                 |
| Shift+Tab | From an action back to its row; from a row, out of the list |
| Down, Up  | The next or previous row; nothing at the ends               |
| Home, End | The first or last row                                       |
| Enter     | Follows the link, or calls `onSelect`                       |
| Space     | A button row calls `onSelect`                               |

- One row is in the tab order: the row focused last, else the selected row, else the first. A row's actions are in the tab order only while focus is in that row.
- A control added later inside an `actions` snippet that is already rendered stays in the tab order until focus next leaves its row. Render action controls always and turn action buttons off with `disabled`. Keep a link action rendered and enabled: a link `Button` that is disabled and enabled again is back in the tab order.
- On an action, keys belong to the action, so Down on a menu trigger opens its menu. Keys with Control, Alt or Meta are left to the page.
- Disabled rows take focus and do nothing on Enter or Space.
- When the row that has focus is removed, focus goes to the row after it, else the row before it, else the list's Tab stop row. Outside a list, focus goes to the next or previous row.
- J and K are not built in; bind them as in the examples.

Outside a list, each link or button is a Tab stop, followed by its row's actions, and a plain row's controls take Tab themselves. On a coarse pointer rows are at least `--palta-row-h` tall and each action button takes taps over its own width and `--palta-row-h` tall.

## Accessibility

A link row is a link, a button row a button. A selected row says "current page", "current location" or "current" through `aria-current`. The row's name reads the title, the status, the unread count, the second line and the meta, in that order; the icon, the dot and the visible count are hidden from assistive technology. Truncation never shortens the name.

In forced colors a thumbnail without an `Avatar` has a line in the color of the row's text. A hovered link or button row that is not selected or disabled has a `Highlight` line inside its box, and a disabled row is `GrayText`. A selected row is `Highlight` with `HighlightText`, and its badges take `HighlightText` with no fill. Buttons in its actions and in a plain row's `end` sit on `ButtonFace` with `ButtonText` (`GrayText` when disabled), Input, Textarea and native select (`palta-select`) boxes in a plain row's `end` on `Field` with `FieldText` (`GrayText` text when disabled), a checked or indeterminate Checkbox and a checked radio keep their own look, a pressed Toggle keeps its `Highlight` fill, a disabled pressed one its `GrayText` fill, and a text link in a plain row's `end` is `HighlightText` with its underline, as is a trigger that reads as text, such as a `HoverCard.Trigger` or a cut `StatusBadge` reason, in `end` or in the actions. Focus rings in the row and its actions are `HighlightText`, except on a Button in an Input's `end`, whose ring is `CanvasText`.

A `ListRowList` keeps list and link roles, so a screen reader in browse mode reads and follows every row as usual; only Tab and the arrow keys change. Give the list a `label` when the page has other lists.

Lists reset with `list-style: none` lose their list role in WebKit outside a `nav`, so `ListRowList` sets `role="list"` on its `<ul>`. Do the same on a `<ul>` of your own that holds rows.

## Layout

- Parts not given take no room: the spacing between parts is margins on the parts themselves.
- A `thumbnail` is 40 by 40px, or 32 by 32px in a `sm` row, and at most 64 by 48px. It shares its center with the lines of text, and a box taller than the text makes the row taller.
- Without `wrap`, the title and the second line are one line each and end in an ellipsis; the meta, the unread mark and `end` keep their full width.
- On two lines, the meta ends the first line and the unread mark the second, one under the other.
- In right-to-left text the columns mirror. Set `dir` on an element around the rows, and on the `Config`, which places the menus.
- `md` rows are `--palta-row-h` tall on one line (40px, or 34px with `data-density="compact"`); `sm` rows are 32px on one line and 46px on two.

A focused row's link or button draws the focus ring 2px inside its edge, following the row's corners.

## Styling hooks

- `ListRowContent`: `data-slot="list-row-content"`, `data-size`, `data-lines="2"` with a second line, `data-thumbnail`, `data-unread`, `data-wrap`. Parts: `list-row-start` (with `data-status`), `list-row-thumbnail`, `list-row-title`, `list-row-status`, `list-row-unread-text`, `list-row-description`, `list-row-meta`, `list-row-unread`, `list-row-end`.
- `ListRow`: `data-slot="list-row"`, `data-kind` (`link`, `button` or `plain`), `data-size`, `data-selected`, `data-disabled`. The link or button: `data-slot="list-row-target"`. Actions: `data-slot="list-row-actions"`.
- `ListRowList`: `data-slot="list-row-list"`, with a 1px gap between rows.
- `--palta-list-row-thumbnail-width` and `--palta-list-row-thumbnail-height`, on the list or a row: the size of the thumbnails.
- A host sets the content's colors: `--palta-list-row-icon` for the start icon without a status (default `--palta-color-content-tertiary`), `--palta-list-row-detail` for the second line and meta (default `--palta-color-content-tertiary`), and `--palta-list-row-disabled`, which wins over every part's own color. The title takes the host's color, and `--palta-color-content-primary` when unread.
- A host with controls over the end of the row sets `--palta-list-row-reach`, how far they reach into the content box, and `--palta-list-row-cover`, 1 while they show. The meta, unread mark and `end` fade under them, and a line with nothing at its end fades its text where they cover it.
- Messages: `unread` and `unreadCount` give the unread words in the row's name.
