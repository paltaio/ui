# NavTabs

`NavTabs` is a row of links to the pages of one section, such as the members, teams and invitations of a workspace, drawn as line tabs over a rule. `Tabs` switches panels on one page; `NavTabs` links to other pages.

```ts
import { NavTabs, type NavTabsItem } from '@paltaio/ui';
```

## Example

```svelte
<script lang="ts">
	import { page } from '$app/state';
	import { NavTabs, PageHeader, type NavTabsItem } from '@paltaio/ui';

	const sections: NavTabsItem[] = [
		{ href: '/people/members', label: 'Members' },
		{ href: '/people/teams', label: 'Teams' },
		{ href: '/people/invitations', label: 'Invitations' }
	];

	const within = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
	const current = $derived(sections.find(({ href }) => within(page.url.pathname, href))?.href);
</script>

<div class="people">
	<PageHeader title="People" description="Who can open this workspace and what they can do." />
	<NavTabs label="People" items={sections} {current} />
</div>

<style>
	.people {
		container-type: inline-size;
	}

	.people > :global(.palta-nav-tabs) {
		--palta-nav-tabs-inset: calc(
			var(--palta-page-header-inset, var(--palta-space-5)) - var(--palta-space-3)
		);
	}

	@container (inline-size < 32rem) {
		.people > :global(.palta-nav-tabs) {
			--palta-nav-tabs-inset: calc(var(--palta-space-4) - var(--palta-space-3));
		}
	}
</style>
```

The app decides which page is current and passes its `href` as `current`; the row never reads the URL. Here a section is current on its own path and on every path below it, so `/people/members/41` marks Members and `/people/teams-archive` marks none.

To start the first label on the `PageHeader` title's text edge, the example puts both in a block with `container-type: inline-size` that fills its column, and sets `--palta-nav-tabs-inset` on the row to the header's side padding less the links' `--palta-space-3`, switching where the header does, at 32rem. Set `--palta-page-header-inset` on an element around both, not on the header.

## Counts and dots

A link can show how many items its page holds, or a dot when something there is new:

```ts
const sections: NavTabsItem[] = [
	{ href: '/workers/web-01', label: 'Overview' },
	{ href: '/workers/web-01/runs', label: 'Runs', count: runs },
	{ href: '/workers/web-01/sessions', label: 'Sessions', count: open, markLabel: `${open} open` },
	{ href: '/workers/web-01/logs', label: 'Logs', dot: logsNew }
];
```

The fields work as the props of the same names on a `Tabs` trigger (`Tabs`, Counts and dots): the digits, "99+", the words in the link's name, nothing below 1, and a count over a dot. On a link the count turns `--palta-color-content-secondary` while the link is current, and a label too long for the row is cut before the count is.

A page with nothing to show for the object:

- Kept, with no count: the page can list items and lists none now, such as Deliveries before a webhook has sent one. Leave `count` out or pass 0, and let the page show its empty state. The row keeps its shape as the data changes, and links to the page keep working.
- Left out: the page cannot apply to the object, such as Webhooks for a resource that sends none. Leave its item out of `items`, and never the current page's.

The row has no disabled links.

## Props

Renders a `<nav>`, which gets the attributes it does not name. With no items it renders nothing.

| Prop      | Type            | Default | Notes                                                                                   |
| --------- | --------------- | ------- | --------------------------------------------------------------------------------------- |
| `items`   | `NavTabsItem[]` |         | Required. The links, in order                                                           |
| `current` | `string`        |         | The `href` of the current item. With no item whose `href` equals it, no link is current |
| `label`   | `string`        |         | Required. The landmark's name                                                           |
| `ref`     | `HTMLElement`   |         | Bindable, the `nav`                                                                     |

`NavTabsItem`:

| Field       | Type      | Notes                                                                     |
| ----------- | --------- | ------------------------------------------------------------------------- |
| `href`      | `string`  | Required. Where the link goes. Unique in the row; its key                 |
| `label`     | `string`  | Required. The link's text                                                 |
| `count`     | `number`  | Items on the page, shown after the label. Nothing below 1                 |
| `max`       | `number`  | The largest count shown, 99 by default; above it the link shows "99+"     |
| `dot`       | `boolean` | A dot after the label. Ignored while a count shows                        |
| `markLabel` | `string`  | Read after the label in place of the number or "New", such as "3 waiting" |

## Behavior

- Links are plain `<a href>`, so the app's router handles a click on one. A middle click, or a click with Control, Meta or Shift, opens the link as the browser does. An `onclick` on `NavTabs` goes to the `nav`, where it sees clicks on the links.
- Every link is a stop in the tab order, in item order, and Enter follows the focused link. The row has no keys of its own: the arrow keys, Home and End do what the browser does.
- When the links do not fit, the row wraps onto more lines. A label wider than the row is cut with an ellipsis on one line.
- Links are 32px tall, and as tall as `--palta-row-h` on a coarse pointer, 40px at the default density.
- The current link draws a 2px line along its bottom edge.
- A 1px rule runs under the row across its full width. When the current link is on the row's last line, its line covers the rule.
- On a pointer that can hover, the link under it turns to the primary text color.
- In right-to-left text the row runs right to left, and a cut label ends with the ellipsis on the left.

## Accessibility

The row is a navigation landmark named by `label`. With two rows on one page, give them different labels. The links are items of a list with `role="list"`. The current link has `aria-current="page"`, and no other link has the attribute. A cut label keeps its full text in the link's name.

Keyboard focus draws the focus ring 2px inside the link, 4px short of its top and bottom, clear of the line. A click draws no ring.

Link text is `--palta-color-content-secondary`, and `--palta-color-content-primary` on the current link. The line is `--palta-color-accent` and the rule `--palta-color-border-default`.

In forced colors the rule is `CanvasText`, the line `Highlight`, link text, counts and dots the system link color, and the focus ring `CanvasText`.

## Styling hooks

- Root: `data-slot="nav-tabs"`; its bottom border is the rule. List: `data-slot="nav-tabs-list"`. Item: `data-slot="nav-tabs-item"`.
- Link: `data-slot="nav-tabs-link"`, and `aria-current="page"` on the current one. It draws the line on its `::after` and the focus ring on its `::before`.
- Label, inside the link: `data-slot="nav-tabs-label"`. After it, a count or a dot, `data-slot="nav-tabs-mark"` with `data-mark` (`count` or `dot`), and its hidden words, `data-slot="nav-tabs-mark-text"`.
- `--palta-nav-tabs-inset`: the root's side padding, 0 when unset. The rule still runs the full width.
