# Tree

`Tree` is a hierarchy the user moves through with the keyboard and picks one row from, such as a file browser panel, a run and the runs it started, or settings sections. The app keeps the data, the selected row, and the open rows; the tree renders the rows it is given. Its parts are `Tree.Root` and `Tree.Item`.

```js
import { Button, DropdownMenu, Icon, ListRowContent, StatusBadge, Time, Tree } from '@paltaio/ui';
import { iconEntry, iconFiles, iconMore } from '@paltaio/ui/icons';
```

## Examples

Name the tree with `label` or `aria-labelledby`. Nest rows by rendering `Tree.Item`s in the `items` snippet of their parent. A row with no `row` snippet shows its children, or else `label`, as plain text:

```svelte
<Tree.Root label="Files">
	<Tree.Item value="docs" label="docs">
		{#snippet items()}
			<Tree.Item value="docs/guide.md">guide.md</Tree.Item>
			<Tree.Item value="docs/api.md">api.md</Tree.Item>
		{/snippet}
	</Tree.Item>
	<Tree.Item value="README.md">README.md</Tree.Item>
</Tree.Root>
```

`value` is unique in the whole tree, so use a key such as the path, not the name.

### Rows with icons and trailing content

The `row` snippet holds the row content after the chevron: an `Icon`, the text, then badges or buttons. Wrap the text in an element with the `palta-tree-label` class: it takes the free width, ends long text in an ellipsis, and pushes what follows it to the end of the row. Give a row with a `row` snippet a `label`; without one, typeahead and the accessible name use all the text in the row, badges included:

```svelte
<Tree.Item value={file.path} label={file.name}>
	{#snippet row()}
		<Icon icon={iconEntry} />
		<span class="palta-tree-label" title={file.name}>{file.name}</span>
		<StatusBadge variant="ghost" status="success">Synced</StatusBadge>
	{/snippet}
</Tree.Item>
```

A row with a status and a time at its end can hold a one-line `ListRowContent` in place of the label and badges; the row brightens its icon on hover and when selected, lifts its meta to the secondary color when selected, and grays every part when disabled (see [ListRow](list-row.md)):

```svelte
<Tree.Item value={run.id} label={run.name}>
	{#snippet row()}
		<ListRowContent title={run.name} status="progress" statusLabel="Running">
			{#snippet meta()}<Time value={run.startedAt} relative exact={false} />{/snippet}
		</ListRowContent>
	{/snippet}
</Tree.Item>
```

### Data of any depth

The tree does not walk the data. Render each item from a snippet that renders itself for each child:

```svelte
<script>
	const entries = [
		{ path: 'src', name: 'src', children: [{ path: 'src/main.ts', name: 'main.ts' }] },
		{ path: 'README.md', name: 'README.md' }
	];
</script>

{#snippet entry(item)}
	<Tree.Item value={item.path} label={item.name}>
		{#snippet row()}
			<Icon icon={item.children ? iconFiles : iconEntry} />
			<span class="palta-tree-label">{item.name}</span>
		{/snippet}
		{#snippet items()}
			{#each item.children ?? [] as child (child.path)}
				{@render entry(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

<Tree.Root label="Files">
	{#each entries as item (item.path)}
		{@render entry(item)}
	{/each}
</Tree.Root>
```

### Selection and open rows

`selected` is the `value` of the selected row, and `expanded` the `value`s of the open rows. Bind them, or pass them with `onSelectedChange` and `onExpandedChange` and update them there. The callbacks run on a click or a key only; changing either value from outside calls neither:

```svelte
<script>
	let selected = $state('appearance/theme');
	let expanded = $state(['appearance']);
</script>

<Tree.Root label="Settings" bind:selected bind:expanded>...</Tree.Root>
<SettingsPanel section={selected} />
```

A click on a row selects it. A click on the chevron opens or closes the row without selecting it, and a double click on a parent row opens or closes it.

### Loading children on open

Set `hasChildren` on a row whose children are not loaded yet. It shows the chevron, and opening it calls `onExpandedChange`; load the children there. Until they render, a spinner takes the place of the chevron, and the row stays open with nothing under it. When they render, they show with the open animation. When the children turn out to be none, set `hasChildren` to `false`, or the row keeps loading.

The `empty` snippet shows under an open row that has no children and is not loading. The `error` snippet shows under the row while it is set. The app keeps the error state and clears it when a retry starts:

```svelte
<script>
	import { SvelteSet } from 'svelte/reactivity';

	let folders = $state.raw({});
	const requested = new SvelteSet();
	const failed = new SvelteSet();

	function load(open) {
		for (const path of open) {
			if (requested.has(path)) continue;
			requested.add(path);
			listFolder(path).then(
				(entries) => (folders = { ...folders, [path]: entries }),
				() => failed.add(path)
			);
		}
	}

	function retry(path) {
		failed.delete(path);
		requested.delete(path);
		load([path]);
	}
</script>

{#snippet emptyFolder()}
	Empty folder
{/snippet}

{#snippet entry(item)}
	{const entries = $derived(folders[item.path])}
	{#snippet listError()}
		Could not list {item.name}.
		<Button size="sm" variant="ghost" onclick={() => retry(item.path)}>Retry</Button>
	{/snippet}
	<Tree.Item
		value={item.path}
		label={item.name}
		hasChildren={item.folder && (entries === undefined || entries.length > 0)}
		empty={item.folder ? emptyFolder : undefined}
		error={failed.has(item.path) ? listError : undefined}
	>
		{#snippet items()}
			{#each entries ?? [] as child (child.path)}
				{@render entry(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

<Tree.Root label="Files" onExpandedChange={load}>...</Tree.Root>
```

To load children again, set `loading` on the row: the spinner shows and the children hide until it is `false` again. `loading` also hides the `error` and `empty` messages.

### Row menu

A `DropdownMenu` in the `row` snippet, after the label, opened from a small ghost icon `Button` named after the row:

```svelte
<Tree.Item value={run.id} label={run.name}>
	{#snippet row()}
		<span class="palta-tree-label">{run.name}</span>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						size="sm"
						variant="ghost"
						icon={iconMore}
						aria-label={`Actions for ${run.name}`}
					/>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end">
				<DropdownMenu.Item onSelect={() => openLog(run)}>Open log</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	{/snippet}
</Tree.Item>
```

A click on a button or link in a row leaves the selection alone. Controls in a row are out of the tab order until the row has focus; then Tab reaches them. With a mouse or trackpad, they show while the row is hovered or focused, or a menu opened from it is open; on touch screens they always show. On a coarse pointer a Button in a row takes taps over the row's height.

### Compact rows and guides

`density="compact"` for a denser tree, and `guides` for a faint line down from each open parent along its children:

```svelte
<Tree.Root label="Teams" density="compact" guides>...</Tree.Root>
```

## Tree.Root

| Prop               | Type                           | Default         | Notes                                                                    |
| ------------------ | ------------------------------ | --------------- | ------------------------------------------------------------------------ |
| `label`            | `string`                       |                 | The accessible name. Set this or `aria-labelledby`                       |
| `aria-labelledby`  | `string`                       |                 | The id of the element that names the tree                                |
| `selected`         | `string`                       |                 | Bindable. The `value` of the selected row                                |
| `onSelectedChange` | `(value: string) => void`      |                 | Called when a click or a key selects another row                         |
| `expanded`         | `string[]`                     | `[]`            | Bindable. The `value`s of the open rows                                  |
| `onExpandedChange` | `(expanded: string[]) => void` |                 | Called when a click or a key opens or closes rows, with every open value |
| `density`          | `'comfortable' \| 'compact'`   | `'comfortable'` | Row height, see below                                                    |
| `guides`           | `boolean`                      | `false`         | Draws a line down from each open parent along its children               |
| `class`            | `ClassValue`                   |                 | Goes to the root, after `palta-tree`                                     |
| `ref`              | `HTMLDivElement`               |                 | Bindable                                                                 |

Renders a `<div role="tree">` in the small text size. Other attributes go to it. Comfortable rows are as tall as `--palta-row-h`, and compact rows as tall as `--palta-control-md`. On a coarse pointer, compact rows are as tall as comfortable ones.

## Tree.Item

| Prop          | Type             | Default | Notes                                                                        |
| ------------- | ---------------- | ------- | ---------------------------------------------------------------------------- |
| `value`       | `string`         |         | Required. Unique in the tree                                                 |
| `label`       | `string`         |         | The accessible name and the text typeahead matches. Defaults to the row text |
| `disabled`    | `boolean`        | `false` | Takes focus, but a click or a key does not select it                         |
| `hasChildren` | `boolean`        | `false` | Makes the row a parent before its children render, see Loading children      |
| `loading`     | `boolean`        | `false` | Shows a spinner in place of the chevron, and hides the children              |
| `row`         | `Snippet`        |         | The row content after the chevron                                            |
| `children`    | `Snippet`        |         | The text of a plain row, used when there is no `row`                         |
| `items`       | `Snippet`        |         | The nested `Tree.Item`s                                                      |
| `empty`       | `Snippet`        |         | A message under the open row while it has no children and is not loading     |
| `error`       | `Snippet`        |         | A message under the open row, such as a failed load and a Retry button       |
| `class`       | `ClassValue`     |         | Goes to the item, after `palta-tree-item`                                    |
| `ref`         | `HTMLDivElement` |         | Bindable                                                                     |

Renders a `<div role="treeitem">` that holds its row and, for a parent, a `<div role="group">` with the nested items. Other attributes go to the item. A row is a parent while it has `hasChildren`, `loading`, `empty`, `error`, or nested items, and a parent shows a chevron. Render each `Tree.Item` directly in `Tree.Root` or in the `items` snippet of its parent, with no element around it.

The children of a closed parent stay in the DOM, hidden. Opening and closing animates their height and opacity over `--palta-duration-panel`; under reduced motion they show and hide at once. An open parent that waits for children shows nothing under it; children, or an `empty` or `error` message, that arrive after loading open and fade in the same way.

## Keyboard

One row is in the tab order: the selected row while it shows, else the first row. While focus is in the tree, the focused row takes its place. The keys act on the focused row and move focus between the rows that show. When the focused row is removed, focus moves to its parent, else to the row in the tab order.

| Key            | Action                                                                    |
| -------------- | ------------------------------------------------------------------------- |
| Arrow Down, Up | Moves to the next or previous row, and stops at the ends                  |
| Arrow Right    | Opens a closed parent; on an open parent, moves to its first child        |
| Arrow Left     | Closes an open parent; on a child or a closed parent, moves to its parent |
| Home, End      | Moves to the first or last row                                            |
| Enter, Space   | Selects the row, unless it is disabled                                    |
| `*`            | Opens every closed parent on the level of the row                         |
| Printable keys | Moves to the next row whose label starts with them                        |
| Tab            | Moves to the controls in the row and in its message, then out of the tree |

A message under a row is not a row: the arrow keys pass it. Its controls, such as a Retry button, are in the tab order while the row has focus, after the controls in the row; Shift+Tab goes back to the row. When a control in the row or the message goes away with focus on it, focus moves to the row.

In right-to-left text Arrow Left opens and moves in, and Arrow Right closes and moves out. Typed letters add up for half a second, and a space typed among them is part of the search; the same letter typed again goes on to the next row that starts with it. Typeahead ignores case and accents, so `e` finds "Éditions".

## Accessibility

The rows carry `aria-level`, `aria-setsize`, and `aria-posinset`, a parent `aria-expanded`, the selected row `aria-selected="true"` and the other rows that can be selected `"false"`, and a disabled row `aria-disabled`. A row is `aria-busy` while it loads, and the spinner in place of its chevron is a `Spinner` that announces the loading message. The `empty` or `error` message is a `role="status"` region inside the group, and the row's `aria-describedby` points to it, so the message is the description of the row. A row without `label` is named by its content. A button in a row needs an `aria-label` that names the row.

A focused row, nested or not, draws the focus ring 2px inside its edge.

In forced colors the selected row is `Highlight` with `HighlightText`, a disabled row is `GrayText`, and the guides are `CanvasText`. A hovered row that is not selected or disabled, and a row whose menu is open and is not selected, has a `Highlight` line inside its box. In a selected row a badge, an unread title and count take `HighlightText`, Buttons sit on `ButtonFace` with `ButtonText` (`GrayText` when disabled), Input, Textarea and native select (`palta-select`) boxes on `Field` with `FieldText` (`GrayText` text when disabled), a checked or indeterminate Checkbox or a checked radio keeps its own look, a pressed Toggle keeps its `Highlight` fill, a disabled pressed one its `GrayText` fill, and a text link is `HighlightText` with its underline, as is a trigger that reads as text, such as a `HoverCard.Trigger` or a cut `StatusBadge` reason. Focus rings in a selected row are `HighlightText`, except on a Button in an Input's `end`, whose ring is `CanvasText`.

## Styling hooks

- `data-slot` on each part: `tree`, `tree-item`, `tree-row`, `tree-chevron`, `tree-content` (the row content), `tree-group`, `tree-empty`, and `tree-error` (the message rows).
- Root: `data-compact` while `density="compact"`, and `data-guides` while `guides` is set.
- Items: `data-state="open"` or `"closed"` on parents, `data-disabled`, `aria-selected`, and `--palta-tree-depth`, the level counted from 0.
- `--palta-tree-row-h` sets the row height and `--palta-tree-indent` the indent of each level. Set them on the root, through `style` or a class.
- The `palta-tree-label` class ends text in an ellipsis and takes the free width of the row.
