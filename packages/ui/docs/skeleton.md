# Skeleton

`Skeleton` shows placeholder shapes in the layout of content that is loading, such as a list, a tree, a table, or a transcript, and the content replaces it in the same space. Its parts are `Skeleton.Root`, one per loading region, and `Skeleton.Item`, one per shape.

```js
import { Skeleton } from '@paltaio/ui';
```

## Examples

Lay the items out as the content will be: the same rows, gaps, font size, and line height, so nothing moves when the content arrives. Give each `text` item a width close to the text it stands for:

```svelte
<div aria-busy={loading}>
	{#if loading}
		<Skeleton.Root label="Loading sessions" class="rows">
			{#each { length: 6 }, index (index)}
				<div class="row">
					<Skeleton.Item shape="circle" />
					<Skeleton.Item style="inline-size: 70%" />
				</div>
			{/each}
		</Skeleton.Root>
	{:else}
		<ul class="rows">
			{#each sessions as session (session.id)}
				<li class="row"><Icon icon={iconRuns} /> {session.label}</li>
			{/each}
		</ul>
	{/if}
</div>
```

A table that is loading is one `Skeleton.Root` around a `Table` with the same header and `text` items in the cells. Hide the placeholder table from screen readers with `aria-hidden`, so they read the label instead of a table of empty cells. Columns with widths on their `Table.Head` keep their widths when the rows arrive. In an `align="end"` cell, an item sits at the end with `margin-inline-start: auto`:

```svelte
<Skeleton.Root label="Loading hosts">
	<Table.Root aria-hidden="true">
		<Table.Header>
			<Table.Row>
				<Table.Head style="inline-size: 40%">Name</Table.Head>
				<Table.Head>Region</Table.Head>
				<Table.Head align="end">Size</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each { length: 5 }, index (index)}
				<Table.Row>
					<Table.Cell><Skeleton.Item style="inline-size: 5rem" /></Table.Cell>
					<Table.Cell><Skeleton.Item style="inline-size: 3.5rem" /></Table.Cell>
					<Table.Cell align="end">
						<Skeleton.Item style="inline-size: 3rem; margin-inline-start: auto" />
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</Skeleton.Root>
```

Paragraphs of a transcript or an article, with `lines`:

```svelte
<Skeleton.Root label="Loading the transcript" class="paragraphs">
	<Skeleton.Item lines={3} />
	<Skeleton.Item lines={2} />
</Skeleton.Root>
```

## When to use it

- A load of about 1 to 10 seconds, for content with a known layout: a Skeleton.
- A load under a second: nothing. When the time is not known in advance, the show delay, 300ms by default, keeps a load shorter than it from showing shapes.
- A load past 10 seconds: a progress bar with the time or the steps left.
- A single small part, such as one value or a button: a `Spinner`.

## Delay and pulse

The Root is transparent for the show delay after it mounts, then fades in over `--palta-duration-moderate`. It keeps its space during the delay, so a load that ends within it shows no shapes and moves nothing.

The items pulse in opacity from the Root's mount, all in phase, four times 1.2 seconds back and forth, and stop at full opacity 4.8 seconds after the mount. An item added later joins the same phase and stops at the same time. Under reduced motion there is no fade and no pulse: the Root appears after the delay.

## Skeleton.Root

| Prop    | Type             | Default | Notes                                                                                  |
| ------- | ---------------- | ------- | -------------------------------------------------------------------------------------- |
| `label` | `string`         |         | Text screen readers read for the region. Defaults to the `loading` message of `Config` |
| `class` | `ClassValue`     |         | Goes to the `<div>`, after `palta-skeleton`                                            |
| `ref`   | `HTMLDivElement` |         | Bindable                                                                               |

Renders a `<div>` with the label in a visually hidden `<span>` as its first child, then the children: the items and the layout around them. The label is out of flow, so a grid or flex Root lays out only the children. Other attributes go to the `<div>`. The pointer is the progress cursor over the Root.

## Skeleton.Item

| Prop    | Type                            | Default  | Notes                                             |
| ------- | ------------------------------- | -------- | ------------------------------------------------- |
| `shape` | `'text' \| 'block' \| 'circle'` | `'text'` |                                                   |
| `lines` | `number`                        | `1`      | `text` only; the last line is 60% wide            |
| `class` | `ClassValue`                    |          | Goes to the `<span>`, after `palta-skeleton-item` |
| `ref`   | `HTMLSpanElement`               |          | Bindable                                          |

Renders a `<span>` with `aria-hidden="true"`. Set the width and height with `class` or `style`. Other attributes go to the `<span>`. Outside a `Skeleton.Root` it throws an error.

- `text`: fills the inline size and is one line box of the surrounding text tall, with a bar 0.6em tall in the middle, so a line of text in the same font takes its place at the same height. With `lines`, it holds one line each.
- `block`: fills the inline size and is `--palta-control-md` tall, for a field, a button, or an image.
- `circle`: `--palta-icon-md` square, for an icon or an avatar.

## Accessibility

The items are hidden from screen readers, and the Root's label stands for the region. Use one Root per region that loads, not one per row, so the label is read once. Name it after the content, such as "Loading sessions".

Set `aria-busy` on the element the content arrives in while it loads. It does not replace the label.

The label is not a live region. An announced "Loading" tends to arrive after the content it stands for. When the arrival needs announcing, such as results after a search, announce it from a status region that stays mounted.

The shapes are decoration and the label carries the state. In forced colors the shapes are `GrayText`.

## Styling hooks

- `data-slot` on each part: `skeleton`, `skeleton-label`, `skeleton-item`, and `skeleton-line` on each line of an item with `lines`.
- Items: `data-shape`, and `data-lines` with the count when `lines` is more than 1.
- `--palta-skeleton-delay` sets the show delay, 300ms by default, on the Root or an ancestor.
