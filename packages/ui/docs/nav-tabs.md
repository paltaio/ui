# NavTabs

`NavTabs` is a row of links to the pages of one section, such as the members, teams and invitations of a workspace, drawn as line tabs over a rule. `Tabs` switches panels on one page; `NavTabs` links to other pages. With `variant="bar"` it is a bar for the bottom of a phone's screen.

```ts
import { NavTabs, type NavTabsBarItem, type NavTabsItem, type NavTabsTone } from '@paltaio/ui';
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

<PageHeader title="People" description="Who can open this workspace and what they can do.">
	{#snippet tabs()}<NavTabs label="People" items={sections} {current} />{/snippet}
</PageHeader>
```

The app decides which page is current and passes its `href` as `current`; the row never reads the URL. Here a section is current on its own path and on every path below it, so `/people/members/41` marks Members and `/people/teams-archive` marks none.

In `PageHeader`'s `tabs` the row spans the header and starts its first label on the title's text edge. A row placed after a header needs that inset set by hand: put both in a block with `container-type: inline-size` and set `--palta-nav-tabs-inset` on the row to `calc(var(--palta-page-header-inset, var(--palta-space-5)) - var(--palta-space-3))`, and to `calc(var(--palta-space-4) - var(--palta-space-3))` under 32rem, where the header switches.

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

## Bottom bar

`variant="bar"` draws equal cells across the width, each an icon over its label, with the current one filled. Give it three to five items. An item with `onSelect` in place of `href` is a button that opens a sheet, such as the rest of the menu:

```svelte
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { Dialog, NavTabs, type NavTabsBarItem } from '@paltaio/ui';
	import { iconHome, iconList, iconMore } from '@paltaio/ui/icons';

	let { children, review }: { children: Snippet; review: number } = $props();
	let more = $state(false);

	const items: NavTabsBarItem[] = $derived([
		{ href: '/', label: 'Overview', icon: iconHome },
		{
			href: '/tasks',
			label: 'Tasks',
			icon: iconList,
			count: review,
			tone: 'warning',
			markLabel: `${review} to review`
		},
		{ label: 'More', icon: iconMore, open: more, onSelect: () => (more = true) }
	]);

	const path = $derived(page.url.pathname);
	const current = $derived(
		items.find(({ href }) => href && (path === href || path.startsWith(`${href}/`)))?.href
	);
</script>

<div class="app">
	<main>{@render children()}</main>
	<NavTabs variant="bar" label="Main" {items} {current} />
</div>

<Dialog.Root bind:open={more}>
	<Dialog.Content side="bottom" handle closeButton>
		<Dialog.Header><Dialog.Title>More</Dialog.Title></Dialog.Header>
		<Dialog.Body>...</Dialog.Body>
	</Dialog.Content>
</Dialog.Root>

<style>
	.app {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		block-size: 100dvh;
	}

	main {
		overflow-y: auto;
	}

	@media (width >= 48rem) {
		.app > :global([data-slot='nav-tabs']) {
			display: none;
		}
	}
</style>
```

- The app places the bar, last in a column as here or fixed to the bottom edge, and hides it on wide screens.
- The bar keeps its cells above the device's bottom inset, such as a home indicator. Browsers report that inset only to a page whose viewport `meta` has `viewport-fit=cover`.
- A count or a dot sits over the icon, or after the label in an item without one. `tone` sets its color; say what the color means in `markLabel`. With five items keep `max` at 99: a longer count does not fit a cell on a narrow phone.
- On a page that only the sheet links to, `current` matches no item and no cell is filled.
- Cells are at least 48px tall, and a label wider than its cell is cut with an ellipsis.
- The button has `aria-haspopup="dialog"` and `aria-expanded`, and is never current. It takes focus on a press in every browser, so a dialog it opens returns focus to it.
- In forced colors the current cell is `Highlight` with `HighlightText`, a hovered cell has a `Highlight` line inside its edge, and a mark over an icon is `CanvasText` with `Canvas` text.

## Props

Renders a `<nav>`, which gets the attributes it does not name. With no items it renders nothing.

| Prop      | Type              | Default  | Notes                                                                                   |
| --------- | ----------------- | -------- | --------------------------------------------------------------------------------------- |
| `items`   | `NavTabsItem[]`   |          | Required. The links, in order. `NavTabsBarItem[]` in a bar                              |
| `variant` | `'line' \| 'bar'` | `'line'` | `bar` is the bottom bar of a phone                                                      |
| `current` | `string`          |          | The `href` of the current item. With no item whose `href` equals it, no link is current |
| `label`   | `string`          |          | Required. The landmark's name                                                           |
| `ref`     | `HTMLElement`     |          | Bindable, the `nav`                                                                     |

`NavTabsItem`:

| Field       | Type      | Notes                                                                     |
| ----------- | --------- | ------------------------------------------------------------------------- |
| `href`      | `string`  | Required. Where the link goes. Unique in the row; its key                 |
| `label`     | `string`  | Required. The link's text                                                 |
| `count`     | `number`  | Items on the page, shown after the label. Nothing below 1                 |
| `max`       | `number`  | The largest count shown, 99 by default; above it the link shows "99+"     |
| `dot`       | `boolean` | A dot after the label. Ignored while a count shows                        |
| `markLabel` | `string`  | Read after the label in place of the number or "New", such as "3 waiting" |

`NavTabsBarItem`, for `variant="bar"`, has the fields of `NavTabsItem` and:

| Field      | Type                                 | Notes                                                                  |
| ---------- | ------------------------------------ | ---------------------------------------------------------------------- |
| `icon`     | icon data                            | Shown over the label                                                   |
| `tone`     | `'neutral' \| 'warning' \| 'danger'` | The color of the count or the dot, `neutral` by default                |
| `onSelect` | `() => void`                         | In place of `href`: the item is a button, and a press on it calls this |
| `open`     | `boolean`                            | Required with `onSelect`: whether the sheet the button opens is open   |

## Behavior

This section covers the row. The bar's behavior is under Bottom bar.

- Links are plain `<a href>`, so the app's router handles a click on one. A middle click, or a click with Control, Meta or Shift, opens the link as the browser does. An `onclick` on `NavTabs` goes to the `nav`, where it sees clicks on the links.
- Every link is a stop in the tab order, in item order, and Enter follows the focused link. The row has no keys of its own: the arrow keys, Home and End do what the browser does.
- When the links do not fit, the row wraps onto more lines. A label wider than the row is cut with an ellipsis on one line.
- Links are 32px tall, and as tall as `--palta-row-h` on a coarse pointer, 40px at the default density.
- On a coarse pointer keep the first targets under the links at least 8px below them: Buttons and fields take taps up to 8px past their box.
- The current link draws a 2px line along its bottom edge.
- A 1px rule runs under the row across its full width. When the current link is on the row's last line, its line covers the rule.
- On a pointer that can hover, the link under it turns to the primary text color.
- In right-to-left text the row runs right to left, and a cut label ends with the ellipsis on the left.

## Accessibility

The row is a navigation landmark named by `label`. With two rows on one page, give them different labels. The links are items of a list with `role="list"`. The current link has `aria-current="page"`, and no other link has the attribute. A cut label keeps its full text in the link's name.

Keyboard focus draws the focus ring 2px inside the link, 4px short of its top and bottom, clear of the line; in a bar the ring follows the edge of the cell. A click draws no ring.

Link text is `--palta-color-content-secondary`, and `--palta-color-content-primary` on the current link. The line is `--palta-color-accent` and the rule `--palta-color-border-default`.

In forced colors the rule is `CanvasText`, the line `Highlight`, link text, counts and dots the system link color, the focus ring `CanvasText`, and a hovered link has a `Highlight` line on the focus ring's box.

## Styling hooks

- Root: `data-slot="nav-tabs"`; its bottom border is the rule. List: `data-slot="nav-tabs-list"`. Item: `data-slot="nav-tabs-item"`.
- Link: `data-slot="nav-tabs-link"`, and `aria-current="page"` on the current one. It draws the line on its `::after` and the focus ring on its `::before`.
- Label, inside the link: `data-slot="nav-tabs-label"`. After it, a count or a dot, `data-slot="nav-tabs-mark"` with `data-mark` (`count` or `dot`), and its hidden words, `data-slot="nav-tabs-mark-text"`.
- `--palta-nav-tabs-inset`: the root's side padding, 0 when unset. The rule still runs the full width.

A bar has `data-variant="bar"` on the root and the slots of the row for its list, items, links, labels and hidden words. Its button is `data-slot="nav-tabs-button"`, and a mark is a `CountBadge` or a `CountDot`.

- `--palta-nav-tabs-surface`: the bar's fill, `--palta-color-surface-base` when unset. Marks over icons are ringed in it, so keep it opaque.
- `--palta-nav-tabs-safe-bottom`: the room under the cells, `env(safe-area-inset-bottom, 0px)` when unset.
