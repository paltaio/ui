# CountBadge

`CountBadge` and `CountDot` are hidden from screen readers, so the control or row they mark says the count in its own name: a button's `aria-label`, such as "Inbox, 4 unread", the `unread` of a `ListRow` or `ListRowContent`, or the `badge` of a `Sidebar.Button`. `CountBadge` shows a count such as "3" or "99+", and `CountDot` a dot, beside text or on the corner of an icon in a `CountAnchor`.

```js
import { Button, CountAnchor, CountBadge, CountDot, Icon } from '@paltaio/ui';
import { iconActivity, iconInbox } from '@paltaio/ui/icons';
```

## Examples

Beside text:

```svelte
<span>Unread <CountBadge count={unread} /></span>
<span>Fix the tooltip gap <CountDot /></span>
```

Over an icon button, whose name carries the words:

```svelte
<CountAnchor>
	<Button
		variant="ghost"
		icon={iconInbox}
		aria-label={unread ? `Inbox, ${unread} unread` : 'Inbox'}
	/>
	{#snippet mark()}<CountBadge count={unread} />{/snippet}
</CountAnchor>
```

Over a bare 16px icon:

```svelte
<CountAnchor>
	<Icon icon={iconActivity} />
	{#snippet mark()}<CountDot />{/snippet}
</CountAnchor>
```

A sidebar row shows its count on its icon while the panel is collapsed with `indicator`; see [Sidebar](sidebar.md).

## CountBadge

| Prop    | Type                                                       | Default     | Notes                                                                              |
| ------- | ---------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `count` | `number`                                                   |             | Required. Rounded down. Renders nothing below 1, or for `NaN` or `Infinity`        |
| `max`   | `number`                                                   | `99`        | The largest count shown. Above it the text is `max` followed by "+", such as "99+" |
| `tone`  | `'neutral' \| 'strong' \| 'info' \| 'warning' \| 'danger'` | `'neutral'` | `strong` is a solid pill over an icon; inline it looks like `neutral`              |
| `ref`   | `HTMLSpanElement`                                          |             | Bindable                                                                           |

Renders a `<span aria-hidden="true">`, which gets the attributes it does not name. The digits are in the `Config` locale, and above `max` the text is the `countOver` message of `Config` ("{count}+") with `max` in those digits.

Beside text it is caption text in the tone's color, with no fill. In a `CountAnchor` it is a 14px pill: an overlay fill with a hairline edge and primary text; `info`, `warning` and `danger` tint the fill and color the text; `strong` fills the pill with the primary text color. The count keeps the font's figures; in a column of counts that line up at the end, set `font-variant-numeric: tabular-nums` on the column.

## CountDot

| Prop   | Type                                           | Default     | Notes     |
| ------ | ---------------------------------------------- | ----------- | --------- |
| `tone` | `'neutral' \| 'info' \| 'warning' \| 'danger'` | `'neutral'` | The color |
| `ref`  | `HTMLSpanElement`                              |             | Bindable  |

Renders an empty 6px `<span aria-hidden="true">` in the tone's color, which gets the attributes it does not name.

## CountAnchor

| Prop       | Type              | Default | Notes                             |
| ---------- | ----------------- | ------- | --------------------------------- |
| `children` | `Snippet`         |         | Required. The icon or icon button |
| `mark`     | `Snippet`         |         | A `CountBadge` or `CountDot`      |
| `ref`      | `HTMLSpanElement` |         | Bindable                          |

Renders an inline grid `<span>` around its child, which keeps its size and place, and gets the attributes it does not name. The mark sits on the child's top end corner, the top right, or the top left under `dir="rtl"`, reaching past it by half its own height. A wider count grows toward the inline start, over the child. The mark takes no pointer input, so a press on it lands on the control under it. Wrap the button to put the mark on the button's corner, or the icon to put it on the icon's.

A 2px ring around the mark separates it from the child. The ring defaults to `--palta-color-surface-canvas`; a host on another surface sets `--palta-count-badge-ring` to its own surface. While the control in the anchor has keyboard focus, the ring takes the focus ring's color.

## Accessibility

The name holds the real number; "99+" is only what shows. A mark changes without an announcement; announce what matters through the app's status region. The tone repeats what the words say, so color does not carry meaning on its own.

## Styling hooks

- `data-slot`: `count-badge` (with `data-tone`, and `data-over` above `max`), `count-dot` (with `data-tone`), `count-anchor`.
- `--palta-count-badge-ring`: the ring's color, the surface the anchor sits on. Defaults to `--palta-color-surface-canvas`.
- `--palta-count-badge-tint`: a translucent fill painted over the ring, such as the host's hover fill.
- `--palta-count-badge-pull`: how far the mark reaches past the corner. Defaults to half the mark's height; a smaller pull keeps the mark and its ring inside a small host.
- In forced colors the marks are `CanvasText`, the ring is `Canvas`, and the count over an icon is `Canvas` text.
