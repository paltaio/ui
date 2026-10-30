# PageHeader

`PageHeader` is the top of a page or a view: a trail above, then a row with the title, its status and the actions, then a description. Every part but the title is optional. The title is the page's `h1` unless `heading` sets another level.

```js
import { Breadcrumb, Button, DropdownMenu, PageHeader, Sidebar, StatusBadge } from '@palta/ui';
import { iconClone, iconMore } from '@palta/ui/icons';
```

## Examples

An admin page with a trail back up, a description and a primary action:

```svelte
<PageHeader title="Servers" description="Machines that run sessions for this workspace.">
	{#snippet context()}
		<Breadcrumb
			items={[
				{ id: 'a', label: 'Admin', href: '/admin' },
				{ id: 's', label: 'Servers' }
			]}
		/>
	{/snippet}
	{#snippet actions()}
		<Button variant="primary" size="sm">Pair a server</Button>
	{/snippet}
</PageHeader>
```

A session header that sticks to the top of its scroller, with the sidebar trigger at the start, a status after the title, the agents' lineage under it, and the actions with the primary last:

```svelte
<PageHeader title="Fix the tooltip gap" sticky>
	{#snippet start()}<Sidebar.Trigger />{/snippet}
	{#snippet status()}<StatusBadge status="info">Running</StatusBadge>{/snippet}
	{#snippet description()}
		<Breadcrumb
			label="Lineage"
			items={[
				{ id: 'p', label: 'Planner', href: '/sessions/p', status: 'success', statusLabel: 'Done' },
				{ id: 'f', label: 'Fixer', status: 'info', statusLabel: 'Running' }
			]}
		/>
	{/snippet}
	{#snippet actions()}
		<Button size="sm" icon={iconClone}>Fork</Button>
		<Button size="sm" variant="danger">Stop</Button>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Button {...props} size="sm" variant="ghost" icon={iconMore} aria-label="More actions" />
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				<DropdownMenu.Item>Rename</DropdownMenu.Item>
				<DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	{/snippet}
</PageHeader>
```

With many actions, put the rest in a `DropdownMenu` in `actions`.

## Props

| Prop          | Type                         | Default | Notes                                                                                        |
| ------------- | ---------------------------- | ------- | -------------------------------------------------------------------------------------------- |
| `title`       | `string \| Snippet`          |         | Required                                                                                     |
| `heading`     | `1 \| 2 \| 3 \| 4 \| 5 \| 6` | `1`     | The title's heading level                                                                    |
| `context`     | `Snippet`                    |         | Above the title row: a `Breadcrumb` or a back link                                           |
| `start`       | `Snippet`                    |         | Before the title: a `Sidebar.Trigger`, a back `Button` or an icon                            |
| `status`      | `Snippet`                    |         | After the title: a `StatusBadge`                                                             |
| `actions`     | `Snippet`                    |         | At the end of the title row: `sm` or `md` buttons and a `DropdownMenu` trigger, primary last |
| `description` | `string \| Snippet`          |         | Under the title row: a line of text, or a `Breadcrumb`                                       |
| `sticky`      | `boolean`                    | `false` | Sticks to the top of its scroller, with a fill and a line under it                           |
| `divider`     | `boolean`                    | `false` | Draws the line under the header at rest                                                      |
| `class`       | `ClassValue`                 |         | Goes to the root, after `palta-page-header`                                                  |
| `ref`         | `HTMLDivElement`             |         | Bindable                                                                                     |

Renders a `<div>` with no role, holding one content `<div>`. In it, in this order: the context, the title row (start, then the title and the status, then the actions), and the description in a `<div>`. Parts that are not given are not rendered. Other attributes go to the root.

## Layout

- The content has `--palta-space-4` above and below and `--palta-page-header-inset` at the sides, `--palta-space-5` (20px) when unset. Over a list whose rows have another inset, set the property to match.
- The title is in the display face at the title size. The start, the status and the actions sit in boxes 32px tall, so they center on the title's first line. Buttons in the header take `size="sm"` or `size="md"`.
- An icon-only button first in `start`, such as `Sidebar.Trigger`, moves back toward the edge, so its icon rather than its box lines up with the trail and the description.
- The title row wraps. At 30rem and wider, the title and its status take at least 16rem; when that does not fit beside the start and the actions, the actions go to a line of their own at the inline end. At these widths the title stays on one line and ends with an ellipsis, and the status and the actions keep their width.
- The root is a size container. Under 30rem the content has `--palta-space-3` above and below and `--palta-space-4` at the sides, the title wraps in full, and the actions always take their own row at the inline end, wrapping. The start and the status stay beside the title.
- The description is in the small size and the secondary color, at most 72 characters wide.
- In right-to-left text the header mirrors. Set `dir` on an element around it, and on the `Config`, which places the menus.

## Sticky and divider

- `sticky` sets `position: sticky` at the top of the nearest scrolling ancestor, at `z-index: 2`, with a fill so rows scrolling under it stay hidden. The fill is `--palta-page-header-surface`, or the canvas color when unset; set it where the scroller has another surface. Inside `Sidebar.Inset`, the header sticks to the inset's top and the inset's corners clip it.
- `sticky` and `divider` draw a 1px line in `--palta-color-border-subtle` inside the header's bottom edge.
- In browsers with scroll-driven animations, a sticky header without `divider` hides the line while its scroller is at the top and fades it in over the first 8px of scroll. The fade follows the scroll position, so a header further down its scroller shows the line once the scroller has moved 8px, before it sticks. Elsewhere the line shows at rest. `divider` keeps it shown at rest in every browser.
- In forced colors mode the line is a `CanvasText` border.

## Accessibility

- The title is a heading, `h1` by default. Keep one `h1` per page: a header inside a split view's second pane, or a second header on the page, takes `heading={2}`.
- The header is not a landmark. A `Breadcrumb` in it is its own navigation landmark; give a lineage trail its own `label`, such as "Lineage".
- Truncation only changes how the title looks: the heading's name is the full title. At 30rem and wider the title stays on one line and is cut with an ellipsis, so where titles can be long, also show the full title somewhere visible, such as the sidebar row.
- A sticky header covers what scrolls under it. Set `scroll-padding-block-start` on the scrolling container to at least the header's height, so focused elements and anchor targets scroll into view below it:

```css
.session-scroller {
	scroll-padding-block-start: 6rem;
}
```

- The header takes no keys of its own. Its controls take Tab in order: the context, the start, the actions, then links in the description.

## Styling hooks

- `data-slot` on each part: `page-header`, `page-header-content`, `page-header-context`, `page-header-row`, `page-header-start`, `page-header-title-group`, `page-header-title`, `page-header-status`, `page-header-actions`, `page-header-description`.
- Root: `data-sticky` and `data-divider` while set.
- `--palta-page-header-inset`: the content's side padding at 30rem and wider.
- `--palta-page-header-surface`: the sticky fill.
