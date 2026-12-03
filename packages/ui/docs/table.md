# Table

`Table` is a styled HTML table for lists of records: rows as rounded tiles, sortable column headers, selected rows, and a row for no results. It comes as a card on its own surface or plain on the surface around it. The app keeps the rows, their order, the selection, and paging; the table renders what it is given. Its parts are `Table.Root`, `Table.Caption`, `Table.Header`, `Table.Body`, `Table.Footer`, `Table.Row`, `Table.Head`, `Table.Cell`, `Table.Empty`, `Table.Expand`, and `Table.Group`.

```js
import {
	Button,
	Checkbox,
	DropdownMenu,
	Input,
	Popover,
	Select,
	StatusBadge,
	Table,
	Tooltip
} from '@paltaio/ui';
import {
	iconClose,
	iconDelete,
	iconExpand,
	iconMore,
	iconMove,
	iconRefresh
} from '@paltaio/ui/icons';
```

## Examples

Name the table with `Table.Caption` or `aria-label`:

```svelte
<Table.Root aria-label="Hosts">
	<Table.Header>
		<Table.Row>
			<Table.Head>Name</Table.Head>
			<Table.Head>Region</Table.Head>
			<Table.Head>Status</Table.Head>
			<Table.Head type="number">Size</Table.Head>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each hosts as host (host.name)}
			<Table.Row>
				<Table.Cell>{host.name}</Table.Cell>
				<Table.Cell>{host.region}</Table.Cell>
				<Table.Cell><StatusBadge status="success">Online</StatusBadge></Table.Cell>
				<Table.Cell type="number">{host.size} GB</Table.Cell>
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
		<Table.Cell type="number">{total} GB</Table.Cell>
	</Table.Row>
</Table.Footer>
```

`density="compact"` for a denser list, such as a log of runs:

```svelte
<Table.Root density="compact" aria-label="Backups">...</Table.Root>
```

A compact row is shorter than the focus ring of a small button in it, so a plain compact table keeps 2px under its last row, and over its first row when no caption or header comes before it, and a card keeps the ring in its own padding.

### Column types and two-line rows

`type` on a head and on each cell of its column: `number`, `time` and `id` set the text at the end edge in tabular digits, and `id` also in `--palta-font-mono`. The head does not reach its cells, so set `type` on both, as with `align`. An `align` on the head or cell wins over the type's edge.

```svelte
<Table.Head type="time">Started</Table.Head>
<Table.Head type="id">Commit</Table.Head>
...
<Table.Cell type="time">{run.started}</Table.Cell>
<Table.Cell type="id">{run.commit}</Table.Cell>
```

`density="two-line"` makes body rows 52px tall, for a second line under a cell's text, such as the reason for a state. The second line is the app's markup, a block in the small secondary text that stays on one line:

```svelte
<Table.Root density="two-line" aria-label="Runs">
	...
	<Table.Cell>
		<StatusBadge status="danger">Failed</StatusBadge>
		<span class="reason">{run.reason}</span>
	</Table.Cell>
</Table.Root>

<style>
	.reason {
		display: block;
		overflow: hidden;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		text-overflow: ellipsis;
	}
</style>
```

In a row of another density, a second line makes the row taller.

### Width and column floors

A table fills its container. `width="content"` makes it as wide as its content, never wider than the container, plus a plain table's 12px reach at each side, and a card as wide as its table:

```svelte
<Table.Root width="content" aria-label="Pools">...</Table.Root>
```

When the container is narrower than the table needs, columns share what is left, down to their content. `minWidth` on a head keeps its column at least that wide; past that the table scrolls sideways inside its container:

```svelte
<Table.Head minWidth="12rem">Description</Table.Head>
```

### Two lines and the full text

`lines={2}` on a cell lets its text wrap at word boundaries and stops it at two lines with an ellipsis; the row grows to fit. A word is never broken, so a squeezed table scrolls sideways before it splits one. The full text stays in the cell for screen readers.

A cell that can hold long values needs the full text within reach of the keyboard and touch. Give its column a `minWidth`, and on rows whose value is longer than what two lines at that width hold, put a small ghost icon button after the text that opens a `Popover` with the full text. The button sits in the cell's flow: on those rows the cell's line box, `.palta-table-cell-lines`, becomes a flex line that does not clip, holding the text, clamped on its own, and the button with its whole focus ring. Other rows keep the cell's own clamp:

```svelte
<Table.Head minWidth="16rem">Description</Table.Head>
...
{const long = host.description.length > limit}
<Table.Cell lines={2} class={long ? 'long' : undefined}>
	<span class="text">{host.description}</span>
	{#if long}
		<Popover.Root>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						class="more"
						size="sm"
						variant="ghost"
						icon={iconExpand}
						aria-label={`Full description of ${host.name}`}
					/>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content>{host.description}</Popover.Content>
		</Popover.Root>
	{/if}
</Table.Cell>
```

```css
:global(.long .palta-table-cell-lines) {
	display: flex;
	align-items: center;
	gap: var(--palta-space-1);
	max-block-size: none;
	overflow: visible;
}

.text {
	min-inline-size: 0;
	max-block-size: 2lh;
	overflow: hidden;
}

@supports (-webkit-line-clamp: 2) {
	.text {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
}

:global(.more) {
	flex: none;
}
```

The limit is the number of characters two lines hold at the floor, rounded down: `limit = Math.floor((2 * floor) / charWidth)`, with `floor` the column's `minWidth` in pixels and `charWidth` the average width of a character of the cell's text, measured once from a line of real values (its width over its character count). Text under the limit always fits, so it never gets a button it does not need; text a little over it may fit and still get one. In the stacked layout, a `title` cell stops at two lines of its item: count its `floor` as the item's width, 360px on a narrow phone, less the item's 24px of inline padding and the cells beside the title on its line, with 12px between each. A row with a detail can show the full text there instead.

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

A plain table's text starts on the content edge of the element around it, in line with a heading or a page header above it. The cells keep 12px of padding at each side, so the rows' tiles and fills reach 12px past that edge into the parent's padding: give the parent at least 12px of inline padding, or room on the page. Each box keeps a plain table inside its padding: those with less than 16px of inline padding set `--palta-table-inset`, and in a surface card's `padding="none"` section the text starts 16px in, where the card's text starts, and its rows 4px inside the card. A plain table that is the last child of a surface card's `md` section, with no footer, ends its last row's tile 4px above the section's end, the same 4px it sits inside the card's sides. A `Collapsible.Content` clips its content while it opens and closes, so give a plain table in it 12px of inline padding.

`--palta-table-inset` on an ancestor moves the start of the text that far in from the content edge; `var(--palta-space-3)` keeps the whole table, rows and lines too, inside the parent. A table inside a cell of another table starts from its own cell, whatever inset is set around the outer one.

`Table.Caption` on a plain table starts with the cells' text. A control in it sits in the caption's flow, such as a wrapping flex row of a title and a `Select`, with no negative margins; the caption keeps room above it for the control's focus ring:

```svelte
<Table.Root variant="plain" density="compact" aria-label="Events">
	<Table.Caption>
		<span class="caption">
			<span>Events</span>
			<Select.Root ...>...</Select.Root>
		</span>
	</Table.Caption>
	...
</Table.Root>

<style>
	.caption {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-2);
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
		<Table.Head type="number" sort={sortOf('size')} onSort={() => sortBy('size')}>Size</Table.Head>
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

### Bulk actions

Bulk actions go in a bar above the table, built from `Button`, `Tooltip`, `DropdownMenu`, `Checkbox` and the table's parts. Over a plain table the bar's text starts where the table's text starts. The bar holds its idle content, such as a filter, and its bulk content, the count, the actions and a clear button, in one grid cell, each on one line, so it keeps one height in every state and at every width and the table under it never moves. The content that does not apply is `inert` and fades out. A status region, in the page before the first selection, announces the count. The bar decides from its own width: the app reads the bar's inline size with `bind:clientWidth` and compares it with 32rem in the root font size. On a bar narrower than that, the actions and the clear button are icon-only `Button`s named by `aria-label`, and each action sits in a `Tooltip` with its name; a wider bar shows the names as the buttons' text and renders no tooltips. An action that opens a menu, such as Move, spreads the tooltip's props and then the menu's on its `Button`. The clear press, and an action that removes the selection, move focus to the select-all checkbox:

```svelte
<script>
	import { onMount } from 'svelte';

	let selectAll = $state(null);
	const count = $derived(selected.size);

	/** The count the bulk content shows, kept while it fades out after the selection empties. */
	let shownCount = $state(0);

	function select(names, on) {
		for (const name of names) {
			if (on) selected.add(name);
			else selected.delete(name);
		}
		if (selected.size > 0) shownCount = selected.size;
	}

	function clear() {
		selected.clear();
		selectAll?.focus();
	}

	function removeSelected() {
		deleteHosts([...selected]);
		clear();
	}

	/** The bar's inline size, and the root font size the 32rem limit is read in. */
	let barWidth = $state(0);
	let rem = $state(16);
	onMount(() => {
		rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
	});
	const compact = $derived(barWidth > 0 && barWidth < 32 * rem);
</script>

<!--
An action's button: icon-only with a tooltip of its name on a compact bar, with its name as its
text otherwise. `menu` holds the props of a menu trigger the button also is.
-->
{#snippet action(name, icon, variant, onclick, menu = {})}
	{#if compact}
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} {...menu} size="sm" {variant} {icon} aria-label={name} {onclick} />
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>{name}</Tooltip.Content>
		</Tooltip.Root>
	{:else}
		<Button {...menu} size="sm" {variant} {icon} {onclick}>{name}</Button>
	{/if}
{/snippet}

<div
	class="bar"
	data-state={count > 0 ? 'bulk' : 'idle'}
	bind:clientWidth={barWidth}
>
	<div class="idle" inert={count > 0}>
		<Input aria-label="Filter hosts" bind:value={query} />
	</div>
	<div class="bulk" inert={count === 0}>
		<span class="count" aria-hidden="true">{shownCount} selected</span>
		<div class="actions">
			{@render action('Restart', iconRefresh, undefined, () => restart([...selected]))}
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						{@render action('Move', iconMove, undefined, undefined, props)}
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					{#each regions as region (region)}
						<DropdownMenu.Item onSelect={() => move([...selected], region)}>
							{region}
						</DropdownMenu.Item>
					{/each}
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			{@render action('Delete', iconDelete, 'danger', removeSelected)}
		</div>
		{#if compact}
			<Button
				size="sm"
				variant="ghost"
				icon={iconClose}
				class="clear"
				aria-label="Clear selection"
				onclick={clear}
			/>
		{:else}
			<Button size="sm" variant="ghost" icon={iconClose} class="clear" onclick={clear}>
				Clear selection
			</Button>
		{/if}
	</div>
</div>
<span class="status" role="status">{count > 0 ? `${count} selected` : ''}</span>

<Table.Root variant="plain" aria-label="Hosts">
	<Table.Header>
		<Table.Row>
			<Table.Head>
				<Checkbox
					bind:ref={selectAll}
					aria-label="Select all hosts"
					checked={all}
					indeterminate={some}
					onCheckedChange={(on) =>
						select(
							hosts.map((host) => host.name),
							on
						)}
				/>
			</Table.Head>
			...
		</Table.Row>
	</Table.Header>
	<Table.Body>
		{#each hosts as host (host.name)}
			<Table.Row selected={selected.has(host.name)}>
				<Table.Cell>
					<Checkbox
						aria-label={`Select ${host.name}`}
						checked={selected.has(host.name)}
						onCheckedChange={(on) => select([host.name], on)}
					/>
				</Table.Cell>
				...
```

```css
.bar {
	display: grid;
	align-items: center;
	min-block-size: var(--palta-control-md);
}

.bar > * {
	display: flex;
	grid-area: 1 / 1;
	align-items: center;
	gap: var(--palta-space-2);
	min-inline-size: 0;
	transition:
		opacity var(--palta-duration-quick) var(--palta-ease-standard),
		visibility 0s;
}

/* The content going out stays visible until it has faded; the one coming in shows at once. */
.bar[data-state='bulk'] > .idle,
.bar[data-state='idle'] > .bulk {
	visibility: hidden;
	opacity: 0;
	transition:
		opacity var(--palta-duration-quick) var(--palta-ease-standard),
		visibility 0s var(--palta-duration-quick);
}

.count {
	flex: none;
	font-variant-numeric: tabular-nums;
}

.actions {
	display: flex;
	gap: var(--palta-space-2);
}

.bar :global(.clear) {
	flex: none;
	margin-inline-start: auto;
}

/* The status region is read, not shown. */
.status {
	position: absolute;
	inline-size: 1px;
	block-size: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}
```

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

The header stays at the top of the scroll container while the rows scroll under it, by default where the fill under it is known: on a card table, and on any table inside a surface `Card.Root`, `Dialog.Content`, `Popover.Content`, `HoverCard.Content` or a cell of a card table. A plain table on the page, in a flat `Card.Root` on the page, or inside a `Callout`, a `ToolCall`, a `Question` or a bubble does not stick by default. `stickyHeader` sets it either way. A flat `Card.Root` sets no fill, so a table in it takes the header fill from the surface around the card. The container scrolls the rows only with a bounded height, given through `containerClass`:

```svelte
<Table.Root containerClass="hosts" aria-label="Hosts">...</Table.Root>

<style>
	:global(.hosts) {
		block-size: 20rem;
	}
</style>
```

`stickyHeader="viewport"` also bounds the container to the viewport, so a long table on a page scrolls into view with the page and its header then sticks inside the table's own scroll. Set `--palta-table-sticky-top` on an ancestor to the height the page keeps at its top, such as a sticky page header; the container is then at most `100dvh` less that. Use it on a page, not in a dialog, whose own height already bounds the table:

```svelte
<div style="--palta-table-sticky-top: 3.5rem">
	<Table.Root stickyHeader="viewport" aria-label="Events">...</Table.Root>
</div>
```

The header fills with `--palta-table-surface`. A card table sets it to its own fill, `--palta-color-surface-card`; a surface `Card.Root` sets it to `--palta-color-surface-panel`, and `Dialog.Content`, `Popover.Content` and `HoverCard.Content` to theirs, `--palta-color-surface-overlay`. A plain table elsewhere fills its header with `--palta-color-surface-canvas`; on another surface, set `--palta-table-surface` to that surface's color on the table or an ancestor.

### Stacked layout

With `stack`, a table narrower than 600px lays each body row out as an item, with no sideways scroll. The width that counts is the frame's: a `<div>` the table renders around its scroll container that fills its containing block. In a parent that shrinks to its content, such as an inline flex row or a `fit-content` box, the frame has no width of its own; give the parent a width.

`stack` on each cell places it: `title` on the item's first line, clamped to two lines; `state` and the first two `fact`s on the line under the title, which wraps, so a value that does not fit beside the others moves to the next line and is cut with an ellipsis only when it is wider than the item; each `line`, and each `fact` after the second, on a line of its own. A `fact` or `line` cell shows its `label` before its value. A lone checkbox goes at the start of the first line, and the actions cell and a cell holding a `Table.Expand` at its end, without a role. The actions show without hover. In an item the lone checkbox, the `Table.Expand` and the actions' Buttons are not cut by their cells. On a coarse pointer the checkbox takes taps from the item's top edge to just under its first line and 12px to each side, and those Buttons reach 2px above and below their box, and to the sides as any Button does. On a coarse pointer a link in the title takes taps from 8px above the title's first line to the bottom of its text; the title still stops at two lines.

```svelte
<Table.Root stack aria-label="Hosts">
	...
	<Table.Row selected={selected.has(host.name)}>
		<Table.Cell><Checkbox aria-label={`Select ${host.name}`} ... /></Table.Cell>
		<Table.Cell stack="title">{host.name}</Table.Cell>
		<Table.Cell stack="state"><StatusBadge status="success">Online</StatusBadge></Table.Cell>
		<Table.Cell stack="fact" label="Region">{host.region}</Table.Cell>
		<Table.Cell stack="fact" label="Size" type="number">{host.size} GB</Table.Cell>
		<Table.Cell stack="line" label="Uptime">{host.uptime}</Table.Cell>
		<Table.Cell type="id">{host.id}</Table.Cell>
		<Table.Cell actions>...</Table.Cell>
	</Table.Row>
</Table.Root>
```

A cell with no role and none of those places, such as the id above, is hidden from view in an item and stays in the accessibility tree, read with its column header. Such a cell must hold no control: give a cell with a control a role, or make it the actions cell.

The header is one line of the heads that hold a sort button or a checkbox; the other heads are hidden from view and still name their columns. With no such head, the header row is hidden from view. `width` has no effect on a stacked table: the card fills the frame and the items fill the card. Items take the row's fills: hover, selection and runs of selected rows as one tile. A plain table has lines between items.

### Expanding rows

`detail` on a `Table.Row` is the content of a detail row, one cell across every column, that a `Table.Expand` in the row opens and closes. Several rows can be open at once; `expanded` is bindable, and `onExpandedChange` reports the presses. The table needs a `Table.Header`, whose heads give the column count. Give the details column a `Table.Head` with `actions` and a label such as "Details"; a cell that holds only the `Table.Expand` fits the button.

```svelte
<Table.Head actions>Details</Table.Head>
...
<Table.Row
	bind:expanded={() => open.has(run.id), (on) => (on ? open.add(run.id) : open.delete(run.id))}
>
	{#snippet detail()}
		<pre>{run.log}</pre>
	{/snippet}
	<Table.Cell><Table.Expand label={`Details of ${run.id}`} /></Table.Cell>
	<Table.Cell>{run.id}</Table.Cell>
	...
</Table.Row>
```

The detail grows from no height when it opens and shrinks back before it leaves; a detail open when the row is created shows at once. Wide content inside it never widens the columns. A closed detail is not in the page, so page search does not find its text. In the stacked layout the detail spans the item's width under it.

### Groups

`Table.Group` in place of `Table.Body` holds the rows under a header row with a `label` and a `count`, the app's text. Use one per group:

```svelte
{#each days as day (day.key)}
	<Table.Group label={day.label} count={`${day.events.length} events`}>
		{#each day.events as event (event.id)}
			<Table.Row>...</Table.Row>
		{/each}
	</Table.Group>
{/each}
```

While the table's header sticks, each group's header sticks under it until the next group's covers it; in the stacked layout it leaves with its group's last item. The table needs a `Table.Header`, whose heads give the column count.

## Table.Root

| Prop             | Type                                       | Default         | Notes                                                            |
| ---------------- | ------------------------------------------ | --------------- | ---------------------------------------------------------------- |
| `density`        | `'comfortable' \| 'compact' \| 'two-line'` | `'comfortable'` | Row height, see below                                            |
| `stickyHeader`   | `boolean \| 'viewport'`                    |                 | See Sticky header. Without it, from the variant and the surface  |
| `variant`        | `'card' \| 'plain'`                        |                 | See Card and plain. Without it, from the place of the table      |
| `width`          | `'full' \| 'content'`                      | `'full'`        | See Width and column floors                                      |
| `stack`          | `boolean`                                  | `false`         | See Stacked layout                                               |
| `class`          | `ClassValue`                               |                 | Goes to the `<table>`, after `palta-table`                       |
| `containerClass` | `ClassValue`                               |                 | Goes to the scroll container, for a height or a `max-block-size` |
| `ref`            | `HTMLTableElement`                         |                 | Bindable                                                         |

Renders a `<table>` inside a `ScrollArea` that scrolls both ways and fades the edges with more content beyond them. Other attributes, such as `aria-label` and `id`, go to the `<table>`. With `width="full"`, the default, the table fills the width of its container; a table wider than its container scrolls sideways inside it and never widens the page.

The header row is as tall as `--palta-control-md`. Comfortable rows are 36px tall, compact rows as tall as `--palta-control-md`, and two-line rows 52px. On a coarse pointer, body rows of every density are at least as tall as `--palta-row-h`. The scroll container holds the height of a body row for the current pointer type as `--palta-table-body-row-h`, so a `containerClass` can size the container in rows, such as a list that keeps a full page's height:

```css
.page {
	/* The header row, 20 body rows and the card's padding around them. */
	min-block-size: calc(
		var(--palta-control-md) + 20 * var(--palta-table-body-row-h) + 2 * var(--palta-space-1)
	);
}
```

## Table.Head

| Prop       | Type                                    | Default  | Notes                                                                                       |
| ---------- | --------------------------------------- | -------- | ------------------------------------------------------------------------------------------- |
| `align`    | `'start' \| 'center' \| 'end'`          |          | `end` also sets tabular digits. Without it, from `type`                                     |
| `type`     | `'text' \| 'number' \| 'time' \| 'id'`  | `'text'` | See Column types. Set it on the column's cells too                                          |
| `minWidth` | `string`                                |          | A CSS length, the least width of the column                                                 |
| `sort`     | `'ascending' \| 'descending' \| 'none'` |          | Sets `aria-sort`. Leave it unset on columns that do not sort                                |
| `onSort`   | `() => void`                            |          | Renders the label as a button that calls it                                                 |
| `actions`  | `boolean`                               | `false`  | Heads a column of row actions, see Row menu                                                 |
| `colspan`  | `number`                                | `1`      | Counts as that many columns for the rows that span them, read once when the head is created |
| `ref`      | `HTMLTableCellElement`                  |          | Bindable                                                                                    |

Renders a `<th scope="col">` with the label in the caption size and the tertiary color. With `onSort`, the label is a `<button type="button">` with an indicator after it: a caret up while `ascending`, a caret down while `descending`, and up and down carets otherwise. At the end edge the indicator goes before the label. With `minWidth` the label sits in a block of that least width. The header of the sorted column is in the secondary color. On a device that hovers, the indicator of a column that is not sorted shows only while the pointer is over the button or it has keyboard focus. On a coarse pointer a sort button takes taps over the header row's height.

## Table.Row

| Prop               | Type                          | Default | Notes                                                                |
| ------------------ | ----------------------------- | ------- | -------------------------------------------------------------------- |
| `selected`         | `boolean`                     |         | Sets `aria-selected`. Leave it unset on rows that cannot be selected |
| `enter`            | `boolean`                     | `false` | Read when the row is created. The row grows in, see below            |
| `detail`           | `Snippet`                     |         | Read when the row is created. See Expanding rows                     |
| `expanded`         | `boolean`                     | `false` | Bindable. Whether the detail is open                                 |
| `onExpandedChange` | `(expanded: boolean) => void` |         | Called when the row's `Table.Expand` opens or closes the detail      |
| `ref`              | `HTMLTableRowElement`         |         | Bindable                                                             |

Renders a `<tr>`. In `Table.Body`, a row is a tile with 6px corners: it fills with `--palta-color-state-hover` under a hovering pointer, and while selected, hovered or not, with `--palta-color-state-selected`, a lit top edge and a `--palta-color-border-subtle` ring. Adjacent selected rows form one tile. In a plain table, the lines above and below a filled row drop out.

A body row created with `enter` grows from no height to its own over `--palta-duration-panel` with `--palta-ease-standard`, while its cells fade in and settle down over `--palta-duration-quick` with `--palta-ease-enter`, so the content after the table moves down with it. Give it to the rows a "Show more" adds, not to the rows of the first load. Each cell of such a row holds its content in a `<div>`, which clips it while the row grows. Content taller than a body row reaches its full height only at the end. While it grows, the row takes no hover fill, and with a mouse or trackpad its actions show only as they do while the pointer is outside the row. Under reduced motion the row shows in full at once. A stacked row created with `enter` fades in at its full height, and grows only where the browser can animate to an automatic height.

## Table.Cell

| Prop      | Type                                     | Default  | Notes                                                     |
| --------- | ---------------------------------------- | -------- | --------------------------------------------------------- |
| `align`   | `'start' \| 'center' \| 'end'`           |          | `end` also sets tabular digits. Without it, from `type`   |
| `type`    | `'text' \| 'number' \| 'time' \| 'id'`   | `'text'` | See Column types                                          |
| `lines`   | `1 \| 2`                                 | `1`      | See Two lines and the full text                           |
| `stack`   | `'title' \| 'state' \| 'fact' \| 'line'` |          | The cell's place in the stacked layout                    |
| `label`   | `string`                                 |          | Shown before the value of a stacked `fact` or `line` cell |
| `actions` | `boolean`                                | `false`  | Holds the row's actions, see Row menu                     |
| `ref`     | `HTMLTableCellElement`                   |          | Bindable                                                  |

Renders a `<td>`. Its text stays on one line and ends in an ellipsis past the cell's `max-inline-size`. A `Checkbox` alone in a cell, or in a `Table.Head`, sits in the middle of the row, and its column is as wide as the checkbox; so is a column of cells that hold only a `Table.Expand`.

A link (`<a href>`) in a cell takes clicks 24px each way, and 44px on a coarse pointer, without changing its size; the cell cuts the area, so a row shorter than that gives it the row's height. The area is the link's `::before`, and the link gets `position: relative`, so an absolutely positioned child or pseudo-element of the link is placed against the link, not the cell or the row. A link with a `data-slot` attribute is left as it is. A Checkbox or Button in a cell takes the pointer through its own area. A HoverCard trigger that is the only element in a cell or head takes the same area; a trigger beside another element in its cell keeps its box.

## Table.Empty

| Prop  | Type                  | Default | Notes    |
| ----- | --------------------- | ------- | -------- |
| `ref` | `HTMLTableRowElement` |         | Bindable |

Renders a `<tr>` with one `<td>` across every column of `Table.Header`, counting each `Table.Head` by its `colspan`, and follows the header when columns come and go. The children are centered in a column in the secondary color, and their text wraps. The row takes no hover fill.

## Table.Expand

| Prop    | Type                | Default | Notes                                                    |
| ------- | ------------------- | ------- | -------------------------------------------------------- |
| `label` | `string`            |         | Required. The button's name, such as "Details of web-01" |
| `ref`   | `HTMLButtonElement` |         | Bindable                                                 |

Renders a small ghost icon `Button` with `aria-expanded`, and `aria-controls` naming the detail cell while the detail row is in the page. Its chevron points to the end edge while the detail is closed and down while it is open. It throws outside a `Table.Row` with a `detail`.

## Table.Group

| Prop    | Type                      | Default | Notes                                    |
| ------- | ------------------------- | ------- | ---------------------------------------- |
| `label` | `string`                  |         | Required. The group's name               |
| `count` | `string`                  |         | Shown after the label, such as "12 runs" |
| `ref`   | `HTMLTableSectionElement` |         | Bindable                                 |

Renders a `<tbody>` whose first row is a `<th scope="rowgroup" role="rowheader">` across every column, which heads every cell of the group. The header is `--palta-control-md` tall, in the caption size, the label in the secondary color and the count in the tertiary one, on `--palta-table-surface`. A group after another starts `--palta-space-2` lower. Its rows are body rows.

## Table.Caption, Table.Header, Table.Body, and Table.Footer

`Table.Caption` renders a `<caption>`, the first child of `Table.Root`, start-aligned above the table in the small size: in the secondary color on a plain table, with its text in line with the cells', and in the primary color in the band at the top of a card. `Table.Header` renders a `<thead>` with a line in `--palta-color-border-subtle` under it, `Table.Body` a `<tbody>`, with the same line between rows in a plain table, and `Table.Footer` a `<tfoot>` with the line above it. Each line runs from the first cell's text to the last cell's. Each takes `class` and a bindable `ref`, and passes other attributes to its element. A table has one header row.

## Accessibility

The parts are native table elements, so screen readers announce the table, its column headers, and the row and column of each cell. Name the table with `Table.Caption` or `aria-label`. A sort button is named by its column label, and the column header announces its `aria-sort`. A checkbox in a row needs an `aria-label` that names the row, as does a row menu button.

Tab moves through the sort buttons, the checkboxes, and the menu buttons; Enter and Space press a sort button. The scroll container is in the tab order while the table overflows it, so the keyboard can scroll the table.

A details button announces whether its detail is open. A `stack` table writes the ARIA role of each part, `table`, `rowgroup`, `row`, `columnheader`, `cell` and `rowheader`, so screen readers keep the table's structure while its parts are laid out as items.

In forced colors a card's edge is drawn as an outline, the lines run the full width of the row, and a selected row is filled with `Highlight`, with its text, glyphs, badge edges, unread dot and focus rings in `HighlightText`, except on a Button in an Input's `end`, whose ring is `CanvasText`. In it, Buttons sit on `ButtonFace` with `ButtonText` (`GrayText` when disabled), Input, Textarea and native select (`palta-select`) boxes on `Field` with `FieldText` (`GrayText` text when disabled), a checked or indeterminate Checkbox and a checked radio keep their own look, a pressed Toggle keeps its `Highlight` fill, and a disabled pressed one its `GrayText` fill. A trigger that reads as text, such as a `HoverCard.Trigger` or a cut `StatusBadge` reason, is `HighlightText` with its underline, like the row's other text. A hovered sort button has a `Highlight` line inside its box. A group's header has a line under it, and a stacked item draws the selected row's fill and a 1px edge on its own box.

## Styling hooks

- `data-slot` on each part: `table`, `table-caption`, `table-header`, `table-body`, `table-footer`, `table-row`, `table-head`, `table-cell`, `table-empty`, `table-expand`, `table-group`, `table-group-header`, and `table-sort` on a sort button. The detail row is `table-detail` and its content `table-detail-content`; the frame of a `stack` table is `table-frame`; the label of a stacked `fact` or `line` cell is `table-cell-label`.
- The frame of a `stack` table is an inline-size query container named `palta-table`. Its stacked layout applies while the frame is narrower than 600px, as `@container palta-table (inline-size < 600px)`; rules for the stacked items go in the same query.
- Table: `data-variant` with the variant in use, `data-compact` while `density="compact"`, `data-sticky-header` (`''`, or `viewport`) while the header sticks, `data-width`, and `data-stack` with `stack`. The scroll container is a `ScrollArea` with the `palta-table-container` class and the same attributes, and `data-two-line` while `density="two-line"`.
- Heads and cells: `data-align`, `data-type` for a type other than `text`, and `data-actions` while `actions` is set. Cells: `data-stack` with their role. Detail rows: `data-state` (`open` or `closed`). Heads: `aria-sort`. Rows: `aria-selected`, and `data-entering` while a row created with `enter` grows in. The content `<div>` of a cell in such a row: `data-slot="table-cell-content"` and the `palta-table-cell-content` class. The text of a `lines={2}` cell sits in an element with the `palta-table-cell-lines` class.
- `--palta-table-body-row-h` on the scroll container: the height of a body row.
- `--palta-table-inset` on an ancestor: where a plain table's text starts, measured from the content edge of the element around it; `0px` when unset. See Card and plain.
- `--palta-table-reach-end` on a plain table's container, or on its frame for a `stack` table: how far the table, with no `Table.Footer`, reaches past its parent's content box at the block end; `0px` when unset. A surface card's `md` section sets it on its last child. See Card and plain.
- `--palta-table-sticky-top` on an ancestor: the height a page keeps at its top, for `stickyHeader="viewport"`.
- `--palta-table-surface` sets the fill of a sticky header and of group headers, see Sticky header.
