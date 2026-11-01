# Breadcrumb

`Breadcrumb` is a one-line trail of where the reader is, such as a project and a session, or the chain of parents of the node a view shows. Every item but the last is a way back up; the last is the current one.

```ts
import { Breadcrumb, type BreadcrumbItem, type BreadcrumbVariant } from '@palta/ui';
```

## Examples

```svelte
<Breadcrumb
	label="Lineage"
	items={[
		{ id: 'r', label: 'Planner', href: '/s/41/n/r', status: 'progress', statusLabel: 'Running' },
		{
			id: 'c',
			label: 'Researcher',
			href: '/s/41/n/c',
			status: 'warning',
			statusLabel: 'Waiting for you'
		},
		{ id: 'g', label: 'Test writer', status: 'danger', statusLabel: 'Failed' }
	]}
/>

<Breadcrumb
	variant="well"
	items={[
		{ id: 'p', label: 'palta-ui', href: '/p/palta-ui' },
		{ id: 's', label: 'Fix the tooltip gap' }
	]}
/>
```

The default `plain` trail is text crumbs with slashes between them, the ancestors quieter than the current item. `variant="well"` puts the crumbs in a tinted well, with chevrons between them and the current item filled. The well is 28px tall, 4px taller than the plain trail, so give a header that holds it room for 28px. Only its links and buttons take focus; the well itself takes none and cannot be edited.

Place a page's trail before `<main>`. With two trails on one page, give them different names, such as "Breadcrumb" and "Folder path".

## Props

Renders a `<nav>`, which gets the attributes it does not name. With no items it renders nothing.

| Prop       | Type                   | Default        | Notes                                                                 |
| ---------- | ---------------------- | -------------- | --------------------------------------------------------------------- |
| `items`    | `BreadcrumbItem[]`     |                | Required. From the top of the trail; the last item is the current one |
| `label`    | `string`               | `'Breadcrumb'` | The landmark's name. An `aria-labelledby` attribute replaces it       |
| `current`  | `'page' \| 'location'` | `'page'`       | `aria-current` of the last item. `location` for a path inside a panel |
| `maxItems` | `number`               | `4`            | Slots shown at most, the menu trigger counting as one. At least 4     |
| `tooltips` | `boolean`              | `true`         | A tooltip with the full text on every link and button item            |
| `variant`  | `'plain' \| 'well'`    | `'plain'`      | How the trail is drawn. Exported as `BreadcrumbVariant`               |
| `ref`      | `HTMLElement`          |                | Bindable, the `nav`                                                   |

`BreadcrumbItem`:

| Field         | Type         | Notes                                                                |
| ------------- | ------------ | -------------------------------------------------------------------- |
| `id`          | `string`     | Required. Key in the list                                            |
| `label`       | `string`     | Required                                                             |
| `href`        | `string`     | Makes the item a link                                                |
| `onSelect`    | `() => void` | Without `href`, makes the item a button. Not with `href`             |
| `icon`        | icon data    | Leading icon, decorative. With `status`, it replaces the status icon |
| `status`      | badge tone   | The status icon and its color                                        |
| `statusLabel` | `string`     | Required with `status`: the state in words, such as "Failed"         |

An item with neither `href` nor `onSelect` is plain text. The last item is text whatever it carries.

## Which items show

- With more items than `maxItems`, the trail shows the first item, a menu button, and the last `maxItems - 2` items. The menu holds the items between them, always two or more. `maxItems={Infinity}` keeps every item inline.
- When the trail is narrower than 30rem and has four items or more, it shows a menu button with every ancestor but the parent, then the parent and the current item.
- Neither rule waits for layout: the count rule is applied in the markup and narrow mode in CSS, so the server-rendered trail is already final. Hidden items are `display: none`, so neither a screen reader nor Tab reaches them.
- A menu open while the trail crosses 30rem, as when a phone turns, stays open after its button is hidden; when it closes, focus goes to the page.

## Layout

- The trail is one line and never wraps. Labels truncate with an ellipsis: an ancestor at `--palta-breadcrumb-item-max` (default `12em`), the current item at twice that, and every label shrinks when the row is short of room.
- The `nav` is a size container, so its width comes from its parent, never from its items. It sets `flex: 1 1 auto` and `min-inline-size: 0`; in a flex row, give it the room it should take.
- In right-to-left text the trail runs right to left and the separators mirror. Set `dir` on an element around it, and on the `Config`, which places the menus.

## Keyboard and pointer

- Links and buttons take Tab in order; the current item and text items do not. The trail has no keys of its own.
- Links are plain `<a href>`, so the app's router handles them, and so do the link items in the menus.
- The menu buttons open a `DropdownMenu`.
- On touch screens every link, button and menu button has a hit area 40px tall.

## Accessibility

The trail is a navigation landmark holding an ordered list. The current item carries `aria-current` and is read as the current page or location. Separators are hidden from assistive technology.

A status is in the item's name in words, as `Test writer, Failed`; the icon and its color repeat it. Truncation never shortens the name. On link and button items, a tooltip shows the full text to mouse and keyboard users unless `tooltips` is `false`. Each menu button is named for the number of items it holds, such as "Show 4 more".

## Styling hooks

- Root: `data-slot="breadcrumb"`, `data-variant`. List: `data-slot="breadcrumb-list"`.
- Item: `data-slot="breadcrumb-item"`, `data-current` on the last, `data-narrow="hide"` on the items the narrow trail hides.
- Inside an item: `breadcrumb-link`, `breadcrumb-button`, `breadcrumb-text` or `breadcrumb-current`, holding `breadcrumb-icon` (with `data-status`), `breadcrumb-label` and `breadcrumb-status`, then `breadcrumb-separator`.
- Menu: `data-slot="breadcrumb-more"` with `data-more="count"` or `data-more="narrow"`, then `breadcrumb-more-separator`.
- `--palta-breadcrumb-item-max`: the widest an ancestor's label gets, read on the root.
- Messages: `breadcrumb` names the landmark, `breadcrumbMore` names the menu buttons.
