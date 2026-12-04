# CommandPalette

`CommandPalette` is a search-everything dialog: the app passes pages of grouped items, such as sessions, projects, commands and settings, and the reader types to filter and rank them, then runs one with Enter or opens its page. A shortcut opens it from anywhere outside a modal dialog, and a trigger that looks like a search field opens it from a header. Its parts are `CommandPalette.Root`, `CommandPalette.Trigger` and `CommandPalette.Content`; the rows come from data, not from child components.

```js
import { CommandPalette, scoreMatch } from '@paltaio/ui';
```

## Examples

A root page of groups, a Trigger, and a record of what ran:

```svelte
<script>
	import { goto } from '$app/navigation';

	let open = $state(false);
	const home = {
		id: 'search',
		label: 'Search',
		groups: [
			{
				id: 'recent',
				heading: 'Recent',
				show: 'empty',
				items: [
					{
						id: 'login',
						label: 'Fix login redirect',
						detail: 'Mobile app',
						run: () => void goto('/s/login')
					}
				]
			},
			{
				id: 'commands',
				heading: 'Commands',
				items: [
					{
						id: 'new',
						label: 'New session',
						shortcut: { id: 'new-session', keys: 'mod+shift+o' },
						run: newSession
					},
					{ id: 'theme', label: 'Theme', page: themePage }
				]
			},
			{
				id: 'ask',
				fallback: true,
				items: [{ id: 'ask', label: 'Ask the agent', run: ({ query }) => ask(query) }]
			}
		]
	};
</script>

<CommandPalette.Root root={home} bind:open onRun={(item) => recent.record(item.id)}>
	<CommandPalette.Trigger />
	<CommandPalette.Content />
</CommandPalette.Root>
```

A page of choices with a check, opened from the root by the `Theme` item:

```js
const themePage = {
	id: 'theme',
	label: 'Theme',
	groups: [
		{
			id: 'themes',
			items: ['Light', 'Dark', 'System'].map((label) => ({
				id: label.toLowerCase(),
				label,
				get checked() {
					return theme === label.toLowerCase();
				},
				run: () => (theme = label.toLowerCase())
			}))
		}
	]
};
```

Results from a server, with `load`. Each call gets a signal that aborts when the query changes or the palette closes:

```js
const files = {
	id: 'files',
	label: 'Files',
	placeholder: 'Search files',
	load: async (query, signal) => {
		const response = await fetch(`/api/files?q=${encodeURIComponent(query)}`, { signal });
		return [{ id: 'files', heading: 'Files', items: await response.json() }];
	}
};
```

A `run` that returns an element moves focus there once the palette has closed, such as a notes field:

```js
{ id: 'edit', label: 'Edit notes', run: () => notesField }
```

## CommandPalette.Root

Renders a `Dialog.Root` around its children, and no element of its own.

| Prop            | Type                                                      | Default   | Notes                                                                                                                        |
| --------------- | --------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `root`          | `CommandPage`                                             |           | Required. The first page, under every other                                                                                  |
| `open`          | `boolean`                                                 | `false`   | Bindable                                                                                                                     |
| `onOpenChange`  | `(open: boolean) => void`                                 |           | Called when the user opens or closes the palette, and when a run closes it                                                   |
| `pages`         | `readonly CommandPage[]`                                  | `[]`      | Bindable. The pages above the root; the last one shows. Set it with `open` to open the palette on a page                     |
| `onPagesChange` | `(pages: readonly CommandPage[]) => void`                 |           | Called when the user opens a page or goes back                                                                               |
| `query`         | `string`                                                  | `''`      | Bindable. The text in the field                                                                                              |
| `onQueryChange` | `(query: string) => void`                                 |           | Called when the user changes the text, clears it, or opens a page or goes back                                               |
| `shortcut`      | `HotkeyDefinition \| string \| false`                     | `'mod+k'` | Opens the palette from anywhere outside a modal dialog, also from text fields and editors, and closes it. `false` binds none |
| `onRun`         | `(item: CommandItem, context: CommandRunContext) => void` |           | Called after every run, by Enter, a click, an item shortcut or Mod+Enter. Opening a page is not a run                        |
| `dir`           | `'ltr' \| 'rtl'`                                          |           | Defaults to the direction set on `Config`                                                                                    |

Callbacks are not called when your code sets `open`, `pages` or `query`. When your code changes the top page, the root while no page is open, the query empties unless you set `query` in the same update. After a run closes the palette, it goes back to the root with an empty query once its exit ends, with no callback. A dismiss keeps the page and the query, and the next open selects the text, so typing replaces it.

## CommandPalette.Trigger

A `<button>` with the box and sizes of an `Input`: a search icon, the root page's `placeholder` (or its `label`), which names the button, and the key caps of the shortcut at the end, hidden from assistive technology and carried in `aria-keyshortcuts`. Attributes not listed go to the button.

| Prop    | Type                                                    | Default | Notes                                                                                                  |
| ------- | ------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| `size`  | `'sm' \| 'md'`                                          | `'md'`  | The heights of the `Input` sizes                                                                       |
| `child` | `Snippet<[{ props: CommandPaletteTriggerChildProps }]>` |         | Renders nothing itself: spread `props` onto an element of your own, such as an icon `Button` on phones |
| `ref`   | `HTMLElement \| null`                                   |         | Bindable                                                                                               |

It fills the width of its container. On a touch screen it shows no key caps.

## CommandPalette.Content

A `Dialog.Content` named by `label`. Attributes not listed go to the `<dialog>`.

| Prop       | Type                                                                                               | Default   | Notes                                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------- |
| `label`    | `string`                                                                                           |           | The dialog's name. Defaults to the `commandPalette` message                                                    |
| `height`   | `'fixed' \| 'fit'`                                                                                 | `'fixed'` | `fixed` keeps one height whatever the results; `fit` follows them, with up to 20rem of rows                    |
| `duration` | `number`                                                                                           |           | Milliseconds it animates, opening and closing. Defaults to `--palta-duration-quick`. Reduced motion makes it 0 |
| `easing`   | `string`                                                                                           |           | CSS easing function of the same animations                                                                     |
| `row`      | `Snippet<[CommandItem, { highlighted: boolean; ranges: readonly (readonly [number, number])[] }]>` |           | Replaces the icon and the label of each item's row. `ranges` are the parts of the label that matched           |
| `empty`    | `Snippet<[string]>`                                                                                |           | Replaces the line shown when nothing matches. Gets the query                                                   |
| `footer`   | `Snippet`                                                                                          |           | Replaces the footer's hints                                                                                    |
| `ref`      | `HTMLDialogElement \| null`                                                                        |           | Bindable                                                                                                       |

## Data

`CommandPage`: `id` (unique in the stack), `label` (the crumb, the name of the field and the list, and the placeholder unless `placeholder`), `placeholder`, `groups` and `load(query, signal)`.

A page is known by its `id` at its place in the stack: a new page object with the same `id`, such as one built again from live data, updates the rows in place and keeps the highlight, the loaded groups and the query.

`CommandGroup`: `id` (unique in its page), `heading`, `items`, `show`, `limit` and `fallback`.

- `show: 'empty'` shows the group only while the query is empty, such as pinned or recent items; `'query'` only while it is not; `'always'` is the default.
- `limit` caps the rows a group shows while there is a query; a "Show N more" row after them shows the rest, until the query or the page changes.
- A `fallback` group shows only while there is a query, after every other group and a separator, with every enabled item, neither filtered nor ranked. Its first row takes the highlight when nothing else matches, and Mod+Enter runs it wherever the highlight is.

`CommandItem`: `id` (unique in its group), `label`, `keywords`, `detail`, `icon`, `shortcut`, `checked`, `disabled`, `searchOnly`, `verb`, and either `run(context)` with `keepOpen`, or `page`.

- `run` gets `{ query, page, event }`. Without `keepOpen` the palette closes first, then `run` is called in the same event, so it keeps the user's activation for the clipboard or a popup. It returns where focus goes once the palette has closed: an element, `null` to move none, or nothing for the element that had focus before the palette opened, or the Trigger. Start async work inside it and return none of it: `run: () => void goto(url)`.
- With `keepOpen`, the palette stays open with its query and highlight.
- `page` opens that page in the palette.
- `checked` set to `true` or `false` marks the row as checked or not, with a check column.
- `shortcut` shows as key caps on the row and runs the first enabled item with it while its page is open. The shortcuts of items from `load` show and are not bound. A shortcut with the keys of Escape, Mod+Enter or the palette's own shortcut is not bound, with a warning in development.
- `searchOnly` items show only while the query matches them; `disabled` items show and are skipped.
- `verb` is the footer's word for Enter on the row, `Open` or `Run` by default.

In one page, a second group with the id of another, or a second item with the id of another in its group, is dropped with a warning in development. Groups from `load` have ids apart from the static groups.

## Ranking

With an empty query, a page shows its groups and items in your order. With a query, each group keeps its heading and shows its matching items, best first, with ties in your order; groups go by their best row, and a group with no match hides. Groups from `load` follow, as they came, then the fallback groups.

`scoreMatch(query, label, keywords?)` scores an item, ignoring case and diacritics, and returns `{ score, ranges }`, or `null` for no match. A field scores 100 when it equals the term, 80 when it starts with it, 65 when it holds it right after whitespace, `-`, `_`, `.`, `/` or `@`, 40 when it holds it anywhere else, and 20 when each character of the term starts a word or follows the one before, as "chst" in "Change status". Keywords score at 0.8 of the label. The whole query scores as one phrase first; below 65, a query of several words scores the mean of each word's best field times 0.9, and a word that matches nothing makes it no match. `ranges` are the `[start, end)` UTF-16 indexes of the label that matched, empty when the score came from keywords. It is pure and has no DOM access.

## Keyboard

Focus stays in the field while the palette is open; the highlighted row is its active descendant.

| Key                               | Does                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| Typing                            | Filters and ranks; the highlight goes to the first row                                 |
| Arrow Down, Arrow Up              | Next or previous enabled row, stopping at the ends                                     |
| Alt+Arrow Down, Alt+Arrow Up      | First enabled row of the next or previous group                                        |
| Ctrl+N, Ctrl+P                    | Next or previous row, on Apple platforms                                               |
| Enter, alone or with Shift or Alt | Runs the highlighted row, opens its page, or shows the rest of its group               |
| Mod+Enter                         | Runs the first fallback row with the query                                             |
| Backspace in the empty field      | Goes back a page                                                                       |
| Escape                            | Clears the query; with an empty query goes back a page; on the root closes the palette |
| The palette's shortcut            | Closes it                                                                              |
| An item's shortcut                | Runs the item                                                                          |
| Tab, Shift+Tab                    | Moves through the back button on phones, the field, the clear button and the crumbs    |

A held Backspace, Escape or Enter acts once: holding the key stops at the empty field or the root, and a held Enter never acts on a page it has just opened. Keys that confirm or cancel an input method composition are left to the input method.

## Behavior

- A mouse or pen over a row highlights it; touch does not. A click or a tap on a row does what Enter does.
- A press anywhere in the panel but a button or the field leaves focus in the field. The crumbs, the back button and the clear button focus the field once they act.
- The crumbs show below the field while a page is open; each one goes back to its page. With four pages or more, or with three in a narrow trail, `Breadcrumb` holds the middle ones in a menu.
- After going back, the page's query comes back with the caret at its end, and the row that opened the page is highlighted.
- `load` is called when the palette opens, when a page opens or shows again, and on each change of the query. While a call runs, the last answer stays on screen, and after 800ms a line moves along the field row's bottom edge. An answer whose call was aborted is dropped. A rejection other than an abort clears the page's loaded groups and is logged in development.
- A press on the backdrop, Escape on the root, and the palette's shortcut close it; a press on the back button on the root closes it too.
- The panel sits 14vh from the top of the viewport, 600px wide (`--palta-measure-palette`). The field keeps its place while the results change. Below 600px it fills the viewport, the back button shows, each detail sits under its label, and the rows fill the height below the field and end clear of the device's bottom inset. On a touch screen there are no key caps and no footer.
- The field's text is 16px. On a coarse pointer the Trigger takes taps over a 44px band, as an `Input` does, and the back and clear buttons take 44px areas inside the field row.
- Opening and closing fade and lift the panel over `--palta-duration-quick`. A new page's rows come in from the inline end, and from the start going back, as they fade in over `--palta-duration-fast`. Under reduced motion nothing moves, and the busy line is still.

## Accessibility

The dialog is named by `label`. The field has `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded="true"`, `aria-controls` pointing at the list, `aria-activedescendant` pointing at the highlighted row, and the current page's label as its name. The list has `role="listbox"` and the page's label as its name while a row shows, and `aria-busy` while a load runs; while no row shows it has no role and no name. Groups have `role="group"`, named by their heading. Rows have `role="option"`, `aria-selected="true"` on the highlighted one only, `aria-checked` when `checked` is set, `aria-disabled` when disabled, and `aria-keyshortcuts` with the keys of their shortcut. Key caps and the footer are hidden from assistive technology.

A visually hidden `role="status"` region speaks, while the field has focus: the page's name at once after opening a page or going back, and, once typing pauses, "Loading", the empty line's text, or the number of results, such as "2 results", from `commandResults`, or from `commandResultsOne` for a count in the locale's `one` plural category, such as "1 result". Nothing is spoken on every keystroke.

## Styling hooks

- Trigger: `.palta-input.palta-command-palette-trigger` with `data-slot="command-palette-trigger"` and `data-size`; the placeholder `data-slot="command-palette-trigger-placeholder"`.
- Content: the dialog has `.palta-command-palette`, and holds `data-slot="command-palette"` with `data-page` (the current page's id), `data-height`, `data-busy` while a load runs, and `data-direction="push"` or `"pop"` after a page change.
- Parts: `data-slot="command-palette-field"`, `"command-palette-input"`, `"command-palette-back"`, `"command-palette-clear"`, `"command-palette-crumbs"`, `"command-palette-list"`, `"command-palette-listbox"`, `"command-palette-group"`, `"command-palette-empty"`, `"command-palette-status"` and `"command-palette-footer"`.
- Rows: `.palta-list-item.palta-list-option` with `data-slot="command-palette-item"`, `data-highlighted` and `data-disabled`, `--palta-row-h` tall; key caps in `data-slot="command-palette-shortcut"`.
- In forced colors the highlighted row is `Highlight` with `HighlightText`, a disabled row is `GrayText`, the field row and footer lines are `CanvasText`, and the busy line is `Highlight`.
