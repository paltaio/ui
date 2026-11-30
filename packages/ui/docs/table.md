# Table

`Table` is a styled HTML table for lists of records: rows as rounded tiles, sortable column headers, selected rows, and a row for no results. It comes as a card on its own surface or plain on the surface around it. The app keeps the rows, their order, the selection, and paging; the table renders what it is given. Its parts are `Table.Root`, `Table.Caption`, `Table.Header`, `Table.Body`, `Table.Footer`, `Table.Row`, `Table.Head`, `Table.Cell`, and `Table.Empty`.

```js
import { Button, Checkbox, DropdownMenu, StatusBadge, Table } from '@paltaio/ui';
import { iconDelete, iconMore, iconRefresh } from '@paltaio/ui/icons';
```

## Examples

Name the table with `Table.Caption` or `aria-label`. Numbers go in `align="end"` cells, in tabular digits:

```svelte
<Table.Root aria-label="Hosts">
	<Table.Header>
		<Table.Row>
			<Table.Head>Name</Table.Head>
			<Table.Head>Region</Table.Head>
			<Table.Head>Status</Table.Head>
			<Table.Head align="end">Size</Table.Head>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each hosts as host (host.name)}
			<Table.Row>
				<Table.Cell>{host.name}</Table.Cell>
				<Table.Cell>{host.region}</Table.Cell>
				<Table.Cell><StatusBadge status="success">Online</StatusBadge></Table.Cell>
				<Table.Cell align="end">{host.size} GB</Table.Cell>
			</Table.Row>
		{/each}
	</Table.Body>
</Table.Root>
```

A cell's text stays on one line. Set a `max-inline-size` on a cell to cut long text with an ellipsis there; `title` shows the full text on hover:

```svelte
<Table.Cell style="max-inline-size: 12rem" title={host.name}>{host.name}</Table.Cell>
```

Totals in a footer:

```svelte
<Table.Footer>
	<Table.Row>
		<Table.Cell colspan={3}>{hosts.length} hosts</Table.Cell>
		<Table.Cell align="end">{total} GB</Table.Cell>
	</Table.Row>
</Table.Footer>
```

`density="compact"` for a denser list, such as a log of runs:

```svelte
<Table.Root density="compact" aria-label="Backups">...</Table.Root>
```

### Card and plain

`variant="card"` puts the table on its own surface: a card with the edge and drop of a `Card`, `--palta-shadow-card` and `--palta-shadow-card-drop`, with the rows 4px inside it and no lines between them. `variant="plain"` draws no surface and has lines between the rows.

Without `variant`, the place of the table picks it:

- On the page: `card`.
- In a flat `Card.Root` on the page: `plain`.
- Inside a box: `plain`. The boxes are a surface `Card.Root`, `Dialog.Content` (sheets and `AlertDialog.Content` too), `Popover.Content`, `HoverCard.Content`, a cell of a card table, a `Callout`, a `ToolCall`, a `Question` and a bubble `Message.Body`.

Set `variant` to choose on the page and in a flat card, such as a plain table under a `PageHeader`:

```svelte
<Table.Root variant="plain" aria-label="Hosts">...</Table.Root>
```

Inside a box the table is plain whatever `variant` says, so a card never sits inside another box.

The cells of a plain table have 12px of padding at each side. To line the text of the first and last columns up with the text around the table, pull the table out by that padding:

```svelte
<div class="hosts">
	<Table.Root variant="plain" aria-label="Hosts">...</Table.Root>
</div>

<style>
	.hosts :global(.palta-table-container) {
		margin-inline: calc(-1 * var(--palta-space-3));
	}
</style>
```

On a card, `Table.Caption` is a band across the top of the card, 40px tall for one line, that holds a title, a count and controls. A compact card with a caption and ghost status badges makes an event log:

```svelte
<Table.Root density="compact" aria-label="Events">
	<Table.Caption>Events</Table.Caption>
	<Table.Header>
		<Table.Row>
			<Table.Head>Time</Table.Head>
			<Table.Head>Level</Table.Head>
			<Table.Head>Message</Table.Head>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each events as event (event.id)}
			<Table.Row>
				<Table.Cell>{event.time}</Table.Cell>
				<Table.Cell>
					<StatusBadge variant="ghost" status={event.level}>{event.label}</StatusBadge>
				</Table.Cell>
				<Table.Cell>{event.message}</Table.Cell>
			</Table.Row>
		{/each}
	</Table.Body>
</Table.Root>
```

A control in the caption that is taller than a line of text, such as a `size="sm"` button, makes the band taller. To keep it at 40px, give the control's wrapper a negative block margin of `calc((var(--palta-leading-small) - var(--palta-control-sm)) / 2)`.

### Sorting

Pass `sort` and `onSort` to each column that sorts. `onSort` gets no arguments; set the next order in it and sort the rows to match:

```svelte
<script>
	let column = $state('name');
	let direction = $state('ascending');

	const sortOf = (key) => (key === column ? direction : 'none');

	function sortBy(key) {
		if (key === column) {
			direction = direction === 'ascending' ? 'descending' : 'ascending';
		} else {
			column = key;
			direction = 'ascending';
		}
	}

	const sorted = $derived(
		hosts.toSorted((a, b) => {
			const order =
				typeof a[column] === 'number' ? a[column] - b[column] : a[column].localeCompare(b[column]);
			return direction === 'ascending' ? order : -order;
		})
	);
</script>

<Table.Header>
	<Table.Row>
		<Table.Head sort={sortOf('name')} onSort={() => sortBy('name')}>Name</Table.Head>
		<Table.Head>Status</Table.Head>
		<Table.Head align="end" sort={sortOf('size')} onSort={() => sortBy('size')}>Size</Table.Head>
	</Table.Row>
</Table.Header>
```

Set `sort="none"` on each column that can sort but does not sort the rows right now. Only the column that sorts them takes `'ascending'` or `'descending'`.

### Selection

A `Checkbox` in the first cell of each row, `selected` on the row, and a select-all `Checkbox` in the header that is `indeterminate` while some rows are selected. Keep the selection in a `SvelteSet`, by a key that stays the same when the rows reorder:

```svelte
<script>
	import { SvelteSet } from 'svelte/reactivity';

	const selected = new SvelteSet();
	const all = $derived(hosts.length > 0 && hosts.every((host) => selected.has(host.name)));
	const some = $derived(!all && hosts.some((host) => selected.has(host.name)));
</script>

<Table.Header>
	<Table.Row>
		<Table.Head>
			<Checkbox
				aria-label="Select all hosts"
				checked={all}
				indeterminate={some}
				onCheckedChange={(on) => {
					if (on) for (const host of hosts) selected.add(host.name);
					else selected.clear();
				}}
			/>
		</Table.Head>
		<Table.Head>Name</Table.Head>
	</Table.Row>
</Table.Header>
<Table.Body>
	{#each hosts as host (host.name)}
		<Table.Row selected={selected.has(host.name)}>
			<Table.Cell>
				<Checkbox
					aria-label={`Select ${host.name}`}
					checked={selected.has(host.name)}
					onCheckedChange={(on) => (on ? selected.add(host.name) : selected.delete(host.name))}
				/>
			</Table.Cell>
			<Table.Cell>{host.name}</Table.Cell>
		</Table.Row>
	{/each}
</Table.Body>
```

Bulk actions go in a bar above the table that shows while rows are selected:

```svelte
<div class="bar">
	{#if selected.size > 0}
		<span>{selected.size} selected</span>
		<Button size="sm" icon={iconRefresh} onclick={() => restart([...selected])}>Restart</Button>
		<Button size="sm" variant="danger" icon={iconDelete} onclick={() => remove([...selected])}>
			Delete
		</Button>
		<Button size="sm" variant="ghost" onclick={() => selected.clear()}>Clear selection</Button>
	{:else}
		<span>{hosts.length} hosts</span>
	{/if}
</div>
```

Give the bar a `min-block-size` of `--palta-control-sm`, so the table does not move when the buttons appear.

### Row menu

A `DropdownMenu` in a `Table.Cell` with `actions`, opened from a small ghost icon `Button` named after the row. Give the column a `Table.Head` with `actions`; its label names the column for screen readers and stays hidden from view:

```svelte
<Table.Head actions>Actions</Table.Head>
...
<Table.Cell actions>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					size="sm"
					variant="ghost"
					icon={iconMore}
					aria-label={`Actions for ${host.name}`}
				/>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			<DropdownMenu.Item icon={iconRefresh} onSelect={() => restart([host.name])}>
				Restart
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item icon={iconDelete} variant="danger" onSelect={() => remove([host.name])}>
				Delete
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
</Table.Cell>
```

The actions column is as wide as its content, which sits at the end edge. With a mouse or trackpad, the content of an actions cell shows while the pointer is over the row, while a control in the row has keyboard focus, while a control in the cell has focus, and while a menu opened from the cell is open. On touch screens it always shows. While a menu opened from a row is open, the row keeps the hover fill.

A row can also be the area of a `ContextMenu`, through its trigger's `child`: `<Table.Row {...props}>`. While that menu is open the row keeps the hover fill and has a 1px edge, the lines above and below it are hidden, and a selected row keeps its selected fill and lit top. See [ContextMenu](context-menu.md).

### No results

`Table.Empty` in place of the rows, with a message and an action. It spans every column of the header:

```svelte
<Table.Body>
	{#each found as host (host.name)}
		<Table.Row>...</Table.Row>
	{:else}
		<Table.Empty>
			<p>No hosts match "{query}".</p>
			<Button size="sm" onclick={() => (query = '')}>Clear filter</Button>
		</Table.Empty>
	{/each}
</Table.Body>
```

### Sticky header

`stickyHeader` keeps the header at the top while the rows scroll under it. Give the scroll container a height through `containerClass`:

```svelte
<Table.Root stickyHeader containerClass="hosts" aria-label="Hosts">...</Table.Root>

<style>
	:global(.hosts) {
		block-size: 20rem;
	}
</style>
```

The header fills with `--palta-table-surface`. A card table sets it to its own fill, `--palta-color-surface-card`; a surface `Card.Root` sets it to `--palta-color-surface-panel`, and `Dialog.Content`, `Popover.Content` and `HoverCard.Content` to theirs, `--palta-color-surface-overlay`. A plain table elsewhere fills its header with `--palta-color-surface-canvas`; on another surface, set `--palta-table-surface` to that surface's color on the table or an ancestor.

## Table.Root

| Prop             | Type                         | Default         | Notes                                                              |
| ---------------- | ---------------------------- | --------------- | ------------------------------------------------------------------ |
| `density`        | `'comfortable' \| 'compact'` | `'comfortable'` | Row height, see below                                              |
| `stickyHeader`   | `boolean`                    | `false`         | Keeps the header at the top of the container while the rows scroll |
| `variant`        | `'card' \| 'plain'`          |                 | See Card and plain. Without it, from the surface around the table  |
| `class`          | `ClassValue`                 |                 | Goes to the `<table>`, after `palta-table`                         |
| `containerClass` | `ClassValue`                 |                 | Goes to the scroll container, for a height or a `max-block-size`   |
| `ref`            | `HTMLTableElement`           |                 | Bindable                                                           |

Renders a `<table>` inside a `ScrollArea` that scrolls both ways and fades the edges with more content beyond them. Other attributes, such as `aria-label` and `id`, go to the `<table>`. The table fills the width of its container; a table wider than its container scrolls sideways inside it and never widens the page.

The header row is as tall as `--palta-control-md`. Comfortable rows are 36px tall, and compact rows as tall as `--palta-control-md`. On a coarse pointer, body rows of either density are at least as tall as `--palta-row-h`. The scroll container holds the height of a body row for the current pointer type as `--palta-table-body-row-h`, so a `containerClass` can size the container in rows, such as a list that keeps a full page's height:

```css
.page {
	/* The header row, 20 body rows and the card's padding around them. */
	min-block-size: calc(
		var(--palta-control-md) + 20 * var(--palta-table-body-row-h) + 2 * var(--palta-space-1)
	);
}
```

## Table.Head

| Prop      | Type                                    | Default   | Notes                                                                             |
| --------- | --------------------------------------- | --------- | --------------------------------------------------------------------------------- |
| `align`   | `'start' \| 'center' \| 'end'`          | `'start'` | `end` also sets tabular digits                                                    |
| `sort`    | `'ascending' \| 'descending' \| 'none'` |           | Sets `aria-sort`. Leave it unset on columns that do not sort                      |
| `onSort`  | `() => void`                            |           | Renders the label as a button that calls it                                       |
| `actions` | `boolean`                               | `false`   | Heads a column of row actions, see Row menu                                       |
| `colspan` | `number`                                | `1`       | Counts as that many columns for `Table.Empty`, read once when the head is created |
| `ref`     | `HTMLTableCellElement`                  |           | Bindable                                                                          |

Renders a `<th scope="col">` with the label in the caption size and the tertiary color. With `onSort`, the label is a `<button type="button">` with an indicator after it: a caret up while `ascending`, a caret down while `descending`, and up and down carets otherwise. At `align="end"` the indicator goes before the label. The header of the sorted column is in the secondary color. On a device that hovers, the indicator of a column that is not sorted shows only while the pointer is over the button or it has keyboard focus.

## Table.Row

| Prop       | Type                  | Default | Notes                                                                |
| ---------- | --------------------- | ------- | -------------------------------------------------------------------- |
| `selected` | `boolean`             |         | Sets `aria-selected`. Leave it unset on rows that cannot be selected |
| `enter`    | `boolean`             | `false` | Read when the row is created. The row grows in, see below            |
| `ref`      | `HTMLTableRowElement` |         | Bindable                                                             |

Renders a `<tr>`. In `Table.Body`, a row is a tile with 6px corners: it fills with `--palta-color-state-hover` under a hovering pointer, and while selected, hovered or not, with `--palta-color-state-selected`, a lit top edge and a `--palta-color-border-subtle` ring. Adjacent selected rows form one tile. In a plain table, the lines above and below a filled row drop out.

A body row created with `enter` grows from no height to its own over `--palta-duration-panel` with `--palta-ease-standard`, while its cells fade in and settle down over `--palta-duration-quick` with `--palta-ease-enter`, so the content after the table moves down with it. Give it to the rows a "Show more" adds, not to the rows of the first load. Each cell of such a row holds its content in a `<div>`, which clips it while the row grows. Content taller than a body row reaches its full height only at the end. While it grows, the row takes no hover fill, and with a mouse or trackpad its actions show only as they do while the pointer is outside the row. Under reduced motion the row shows in full at once.

## Table.Cell

| Prop      | Type                           | Default   | Notes                                 |
| --------- | ------------------------------ | --------- | ------------------------------------- |
| `align`   | `'start' \| 'center' \| 'end'` | `'start'` | `end` also sets tabular digits        |
| `actions` | `boolean`                      | `false`   | Holds the row's actions, see Row menu |
| `ref`     | `HTMLTableCellElement`         |           | Bindable                              |

Renders a `<td>`. Its text stays on one line and ends in an ellipsis past the cell's `max-inline-size`. A `Checkbox` alone in a cell, or in a `Table.Head`, sits in the middle of the row, and its column is as wide as the checkbox.

A link (`<a href>`) in a cell takes clicks 24px each way, and 44px on a coarse pointer, without changing its size; the cell cuts the area, so a row shorter than that gives it the row's height. The area is the link's `::before`, and the link gets `position: relative`, so an absolutely positioned child or pseudo-element of the link is placed against the link, not the cell or the row. A link with a `data-slot` attribute is left as it is. A Checkbox or Button in a cell takes the pointer through its own area.

## Table.Empty

| Prop  | Type                  | Default | Notes    |
| ----- | --------------------- | ------- | -------- |
| `ref` | `HTMLTableRowElement` |         | Bindable |

Renders a `<tr>` with one `<td>` across every column of `Table.Header`, counting each `Table.Head` by its `colspan`, and follows the header when columns come and go. The children are centered in a column in the secondary color, and their text wraps. The row takes no hover fill.

## Table.Caption, Table.Header, Table.Body, and Table.Footer

`Table.Caption` renders a `<caption>`, the first child of `Table.Root`, start-aligned above the table in the small size: in the secondary color on a plain table, and in the primary color in the band at the top of a card. `Table.Header` renders a `<thead>` with a line in `--palta-color-border-subtle` under it, `Table.Body` a `<tbody>`, with the same line between rows in a plain table, and `Table.Footer` a `<tfoot>` with the line above it. Each line runs from the first cell's text to the last cell's. Each takes `class` and a bindable `ref`, and passes other attributes to its element. A table has one header row.

## Accessibility

The parts are native table elements, so screen readers announce the table, its column headers, and the row and column of each cell. Name the table with `Table.Caption` or `aria-label`. A sort button is named by its column label, and the column header announces its `aria-sort`. A checkbox in a row needs an `aria-label` that names the row, as does a row menu button.

Tab moves through the sort buttons, the checkboxes, and the menu buttons; Enter and Space press a sort button. The scroll container is in the tab order while the table overflows it, so the keyboard can scroll the table.

In forced colors a card's edge is drawn as an outline, the lines run the full width of the row, and a selected row is filled with `Highlight`, with its text, glyphs, badge edges, unread dot and focus rings in `HighlightText`. In it, Buttons sit on `ButtonFace` with `ButtonText` (`GrayText` when disabled), Input, Textarea and native select (`palta-select`) boxes on `Field` with `FieldText` (`GrayText` text when disabled), a checked or indeterminate Checkbox and a checked radio keep their own look, a pressed Toggle keeps its `Highlight` fill, and a disabled pressed one its `GrayText` fill. A hovered sort button has a `Highlight` line inside its box.

## Styling hooks

- `data-slot` on each part: `table`, `table-caption`, `table-header`, `table-body`, `table-footer`, `table-row`, `table-head`, `table-cell`, `table-empty`, and `table-sort` on a sort button.
- Table: `data-variant` with the variant in use, `data-compact` while `density="compact"`, and `data-sticky-header` while `stickyHeader` is set. The scroll container is a `ScrollArea` with the `palta-table-container` class and the same `data-variant`, `data-compact` and `data-sticky-header`.
- Heads and cells: `data-align`, and `data-actions` while `actions` is set. Heads: `aria-sort`. Rows: `aria-selected`, and `data-entering` while a row created with `enter` grows in. The content `<div>` of a cell in such a row: `data-slot="table-cell-content"` and the `palta-table-cell-content` class.
- `--palta-table-body-row-h` on the scroll container: the height of a body row.
- `--palta-table-surface` sets the fill of a sticky header: `--palta-color-surface-card` on a card table, `--palta-color-surface-panel` in a surface `Card.Root`, `--palta-color-surface-overlay` in a dialog or popover, and `--palta-color-surface-canvas` otherwise.
