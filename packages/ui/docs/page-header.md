# PageHeader

`PageHeader` is the top of a page or a view: the start item, the trail and the actions on the first line, the title with its help, status and caption on that line or under it, then a one-line summary, a row of tabs and a description. Every part but the title is optional. The title is the page's `h1` unless `heading` sets another level.

```js
import {
	Breadcrumb,
	Button,
	ButtonGroup,
	CopyButton,
	DropdownMenu,
	HoverCard,
	NavTabs,
	PageHeader,
	Prose,
	Sidebar,
	StatusBadge
} from '@paltaio/ui';
import { iconGit, iconMore, iconQuestion } from '@paltaio/ui/icons';
```

## Examples

An admin page, in the default `stacked` layout: the trail back up and the action on the first line, the title under it, then a description:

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

A session view in the `inline` layout, sticking to the top of its scroller: the sidebar trigger, the project trail and the title on one line, read as one path ("palta-ui / Fix the tooltip gap"), the status after the title, the agents' lineage under it, and the actions:

```svelte
<PageHeader title="Fix the tooltip gap" variant="inline" sticky>
	{#snippet start()}<Sidebar.Trigger />{/snippet}
	{#snippet context()}
		<Breadcrumb
			items={[
				{ id: 'p', label: 'palta-ui', href: '/p/palta-ui' },
				{ id: 's', label: 'Fix the tooltip gap' }
			]}
		/>
	{/snippet}
	{#snippet status()}<StatusBadge status="progress">Running</StatusBadge>{/snippet}
	{#snippet description()}
		<Breadcrumb
			label="Lineage"
			items={[
				{ id: 'p', label: 'Planner', href: '/sessions/p', status: 'success', statusLabel: 'Done' },
				{ id: 'f', label: 'Fixer', status: 'progress', statusLabel: 'Running' }
			]}
		/>
	{/snippet}
	{#snippet actions()}
		<ButtonGroup size="sm" aria-label="Session">
			<Button icon={iconGit}>Fork</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} icon={iconMore} aria-label="More actions" />
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Rename</DropdownMenu.Item>
					<DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</ButtonGroup>
		<Button size="sm">Stop</Button>
	{/snippet}
</PageHeader>
```

A page for one object, with help beside the title, the object's ID with a copy button, a summary line and tabs for the pages of the object:

```svelte
<PageHeader title="Build and publish">
	{#snippet context()}<Breadcrumb items={[pipelines, pipeline, run]} />{/snippet}
	{#snippet help()}
		<HoverCard.Root>
			<HoverCard.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="sm"
						icon={iconQuestion}
						aria-label="About runs"
					/>
				{/snippet}
			</HoverCard.Trigger>
			<HoverCard.Content aria-label="Runs">
				<Prose size="small">
					<p>
						A run is one execution of a pipeline. Its log, requests and artifacts stay for 30 days.
					</p>
					<p><a href="/docs/runs">Read more</a></p>
				</Prose>
			</HoverCard.Content>
		</HoverCard.Root>
	{/snippet}
	{#snippet caption()}
		{run.id.slice(0, 8)}<CopyButton value={run.id} label="Copy run ID" />
	{/snippet}
	{#snippet summary()}
		<StatusBadge status="danger" variant="ghost">Failed</StatusBadge>
		after 2 min 14 s: exit status 1.
	{/snippet}
	{#snippet actions()}<Button size="sm" variant="primary">Run again</Button>{/snippet}
	{#snippet tabs()}<NavTabs label="Run" items={runTabs} current={path} />{/snippet}
</PageHeader>
```

The title names the page, so a `Breadcrumb` in `context` ends at its parent: its current item stays in the list for assistive tech and is hidden from view. Pass `context` only with a parent to show, a trail of two items or more, or a single back link. A `Breadcrumb` in `description` keeps its current item, and `end` on a trail overrides either.

The actions stay on one line, except that they wrap onto more lines in an `inline` header 32rem wide or wider, take a row of their own under the title in a header under 32rem with a trail, where they also wrap, and move under the title in a header under 32rem without a trail when they would leave the title less than 12rem. Where they may not fit, pass fewer and put the rest in a `DropdownMenu`.

## Tabs, help, caption and summary

- `tabs` takes a `NavTabs` for the pages of a section or an object. The row sits under the title and the summary, spans the header from edge to edge with its rule, and starts its first label on the title's text edge. Its place does not depend on the description, the help, the status, the caption or the summary's text, so moving between the pages it links to leaves it still, as long as they share the title row, the trail and whether there is a summary. On a phone a title that wraps, actions that take a row under it, or a part that wraps onto another line also move it. For in-page `Tabs`, put the `Tabs.List` after the header.
- With `tabs` the header ends at the row's rule: the description goes under the row, 12px under it, and the header has no padding under its last part. Leave `--palta-space-4` between the header and the page under it.
- `help` takes a help button: a `HoverCard` whose trigger is a ghost `sm` icon `Button` with `iconQuestion`, and whose card holds a short explanation of the page, at most about 40 words, with an optional link to more, as in the example above and in the HoverCard docs. Use it in place of a description that would show on every visit. Name the button after its subject, such as "About runs".
- `caption` takes a short identifier of the page's object and a `CopyButton` that copies the whole value. Name the button after the value, such as "Copy run ID". It follows the status on the title's line.
- `summary` takes one line under the title: a `StatusBadge` with `variant="ghost"` and a sentence. The line is kept while the snippet renders nothing, such as while it loads, so nothing under it moves when it fills. A sentence longer than the line is cut with an ellipsis, so keep it to about 45 characters, which fits a phone, and show the full detail elsewhere on the page.

## Props

| Prop          | Type                         | Default     | Notes                                                                                 |
| ------------- | ---------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| `title`       | `string \| Snippet`          |             | Required                                                                              |
| `heading`     | `1 \| 2 \| 3 \| 4 \| 5 \| 6` | `1`         | The title's heading level                                                             |
| `variant`     | `'stacked' \| 'inline'`      | `'stacked'` | `stacked` puts the title under the trail's line, `inline` on it after the trail       |
| `start`       | `Snippet`                    |             | First on the first line: a `Sidebar.Trigger`, a back `Button` or an icon              |
| `context`     | `Snippet`                    |             | On the first line: a `Breadcrumb` of two or more items, or a back link                |
| `help`        | `Snippet`                    |             | After the title: a help button, a `HoverCard` with an icon `Button` as its trigger    |
| `status`      | `Snippet`                    |             | After the title and its help: a `StatusBadge`                                         |
| `caption`     | `Snippet`                    |             | After the status: a short identifier and a `CopyButton`                               |
| `actions`     | `Snippet`                    |             | At the end of the first line: `sm` or `md` buttons, `ButtonGroup`s and a menu trigger |
| `summary`     | `Snippet`                    |             | Under the title, one line: a ghost `StatusBadge` and a sentence                       |
| `tabs`        | `Snippet`                    |             | Under the title and the summary: a `NavTabs`                                          |
| `description` | `string \| Snippet`          |             | Under the title, or under the tabs: a line of text, or a `Breadcrumb`                 |
| `sticky`      | `boolean`                    | `false`     | Sticks to the top of its scroller, with a fill                                        |
| `class`       | `ClassValue`                 |             | Goes to the root, after `palta-page-header`                                           |
| `ref`         | `HTMLDivElement`             |             | Bindable                                                                              |

Renders a `<div>` with no role, holding one content `<div>`. In it, in this order: the start, the context, the title group (the title, the help, the status and the caption, each part after the title after a space in a `<span>` of its own), the actions, the summary, the tabs, and the description in a `<div>`. Parts that are not given are not rendered, except the title group. Other attributes go to the root. `variant` is exported as `PageHeaderVariant`.

## Layout

The root is a size container. "Wide" below is 32rem and wider.

- Wide, the content has `--palta-space-4` above and below and `--palta-page-header-inset` at the sides, `--palta-space-5` (20px) when unset. Over a list whose rows have another inset, set the property to match. The first line is 32px tall, and the start, the trail and the actions center on it. The trail is in the body size.
- `stacked`: the trail fills the space between the start and the actions and truncates, and the title sits under the trail's line in the display face at the title size, on one line with an ellipsis, with the help, the status and the caption after it. On a coarse pointer, with a trail, the title line sits 4px lower, so the help and caption buttons take no taps meant for the trail. The summary and the description are in the body size and the secondary color, the description at most 64 characters wide. The actions stay on one line.
- `inline`: the trail is as wide as its crumbs, and the title follows the slash after the trail's parent on the first line, at the heading size, on one line with an ellipsis. The title with its help, status and caption keeps at least 18rem; the trail and the actions share the rest, so the trail's label truncates and the actions wrap onto more lines at the inline end, beside the summary and the description, or beside the summary only when there are tabs. The trail's column is never narrower than 52px, so a plain trail of one parent keeps at least 32px of its label; keep inline trails to one plain parent, since other trails can shrink further and run into the title. A parent label narrower than 32px leaves a small gap before the title at every width. The summary is in the body size and the secondary color, and the description in the small size and the tertiary color, at most 72 characters wide. When the start, 52px of trail, 18rem and the widest action do not fit, the first line overflows; pass fewer actions there.
- Under 32rem, in both layouts, the content has `--palta-space-2` above, `--palta-space-3` under (`--palta-space-4` in `stacked`) and `--palta-space-4` at the sides. With a trail, the first line is 28px tall and holds the start and the trail in the small size, which takes its narrow form under 30rem of its own width, so a long ancestry shows a menu of the rest and the parent. The title wraps in full under it, and the actions take a row of their own `--palta-space-2` under the title, starting at the text edge and wrapping onto more lines. On a coarse pointer the title line sits 4px lower, so the help and caption buttons take no taps meant for the trail. Without a trail, the start, the title and the actions share the first line while the title keeps at least 12rem beside them, or its longest word or the widest of the help, the status and the caption when wider; otherwise the actions move to a line of their own under the title, starting at the text edge, with `--palta-space-2` between the title's row and the actions' 32px row. When a description follows, it sits `--palta-space-2` under the actions' row, whether they wrapped or sit beside a one-line title; beside a taller title it follows the title's last line. The title wraps between words and breaks a word only when it is wider than the line. A word too wide to fit beside the start moves the title under the start, to the text edge. The help, the status and the caption follow the title's last word, separated by spaces as wide as the gaps the wider layout leaves before them; one that does not fit starts the next line at the text edge. Then come the summary, the tabs and the description, at the text edge.
- With a trail, every line under the first starts at the text edge. Without one, the start keeps a column of its own beside the title, and the title, the help, the status and the caption start after it; in a header 32rem wide or wider, so do the summary and the description. The tabs span the header at every width.
- An icon-only button in `start`, such as `Sidebar.Trigger`, moves back on both sides by the space around its icon, so its icon sits on the text edge, 12px before the trail or the title.
- A plain `Breadcrumb` in `context` or `description` moves back by its crumbs' padding, so its first label starts on the text edge. A lineage in the description has crumbs one line of text tall, and its current item in the secondary color. On a coarse pointer, in an `inline` header 32rem wide or wider, a lineage right under the first line sits 8px lower, so its crumbs take no taps meant for the first line.
- In right-to-left text the header mirrors. Set `dir` on an element around it, and on the `Config`, which places the menus.
- To separate it from the page with a rule, put a `Separator` after it.
- At the top of `Sidebar.Inset`, the first line of a header 32rem wide or wider centers on a 32px first row in `Sidebar.Header`.

## Sticky

- `sticky` sets `position: sticky` at the top of the nearest scrolling ancestor, at `z-index: 2`, with a fill so rows scrolling under it stay hidden. With tabs, the tab row sticks with it. The fill is `--palta-page-header-surface`, or the canvas color when unset; set it where the scroller has another surface. Inside `Sidebar.Inset`, the header sticks to the inset's top and the inset's corners clip it.
- In browsers with scroll-driven animations, a sticky header fades in a 1px line in `--palta-color-border-subtle` inside its bottom edge over the first 8px its scroller moves. The fade follows the scroll position, so a header further down its scroller shows the line once the scroller has moved 8px, before it sticks. Elsewhere, and in forced colors mode, it shows no line.

## Accessibility

- The title is a heading, `h1` by default. Keep one `h1` per page: a header inside a split view's second pane, or a second header on the page, takes `heading={2}`.
- The header is not a landmark. A `Breadcrumb` in it is its own navigation landmark; give a lineage trail its own `label`, such as "Lineage".
- Truncation only changes how the title looks: the heading's name is the full title. Wide, the title stays on one line and is cut with an ellipsis, so where titles can be long, also show the full title somewhere visible, such as the sidebar row.
- A sticky header covers what scrolls under it. Set `scroll-padding-block-start` on the scrolling container to at least the header's height, so focused elements and anchor targets scroll into view below it:

```css
.session-scroller {
	scroll-padding-block-start: 6rem;
}
```

- The header takes no keys of its own. Its controls take Tab in document order: the start, the context, the help, the caption's copy button, the actions, links in the summary, the tabs, then links in the description. In a `stacked` header 32rem wide or wider with a trail, the actions show on the first line, above the help and the caption, and still come after them.
- The help button and the copy button are outside the heading, so the heading's name is the title alone. The tab row is a navigation landmark named by the `NavTabs` `label`.
- The summary is not a live region. Where a change in it needs announcing, add a region of your own. A cut sentence keeps its full text for screen readers.

## Styling hooks

- `data-slot` on each part: `page-header`, `page-header-content`, `page-header-start`, `page-header-context`, `page-header-title-group`, `page-header-title`, `page-header-space` (with `data-for` naming the part after it), `page-header-help`, `page-header-status`, `page-header-caption`, `page-header-actions`, `page-header-summary`, `page-header-tabs`, `page-header-description`.
- Root: `data-variant`; `data-context` while `context` is given; `data-tabs` while `tabs` is given; `data-sticky` while set.
- `--palta-page-header-inset`: the content's side padding, 32rem and wider. The tab row follows it.
- `--palta-page-header-surface`: the sticky fill.
