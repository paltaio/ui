# Marker

`Marker` is a row in a transcript that is no one's message: a note such as "Session resumed" or "Connection lost", or a divider with a label such as "Today". It sits between messages, or inside a message's body between its parts.

```js
import { Marker, Message } from '@paltaio/ui';
import { iconHistory, iconRefresh, iconStatusDanger } from '@paltaio/ui/icons';
```

## Examples

```svelte
<script lang="ts">
	const switchedAt = Date.UTC(2026, 9, 16, 14, 5);
</script>

<Marker icon={iconHistory} data-message="m-41">Session resumed</Marker>
<Marker icon={iconStatusDanger} tone="danger">Connection lost. Retrying.</Marker>
<Marker variant="divider" level={3}>Today</Marker>
<Marker icon={iconRefresh}>
	Switched to the larger model at <Message.Time value={switchedAt} />
</Marker>
```

The text may hold a link, a `Message.Time`, a `Kbd`, or `<code>`. For an icon-only marker, keep the text and hide it visually with the app's own class; the root takes no `aria-label`.

In a `MessageScroller`, put `data-message` on the marker as on a `Message.Root`.

## Props

Renders a `<div>`, which gets the attributes it does not name, except `role`, `aria-label` and `aria-labelledby`.

| Prop      | Type                                                                                    | Default     | Notes                                        |
| --------- | --------------------------------------------------------------------------------------- | ----------- | -------------------------------------------- |
| `variant` | `'note' \| 'divider'`                                                                   | `'note'`    | `divider` centers the text between two lines |
| `icon`    | icon data                                                                               |             | Shown before the text, decorative            |
| `tone`    | `'neutral' \| 'success' \| 'progress' \| 'info' \| 'warning' \| 'danger' \| 'disabled'` | `'neutral'` | The icon's status color                      |
| `level`   | `2 \| 3 \| 4 \| 5 \| 6`                                                                 |             | Makes the text a heading of this level       |
| `ref`     | `HTMLDivElement`                                                                        |             | Bindable                                     |

The children are the text, and are required. `icon` and `tone` apply to notes only; a divider takes neither.

## Layout

- The marker spans its container's width and sets no margins. Its block padding is `--palta-space-2` on a note and `--palta-space-4` on a divider. Its inline padding is `--palta-marker-inset`, which defaults to a bubble `Message.Body`'s padding, so the icon or text lines up with the text of a bubble message. In a transcript of plain messages, set `--palta-marker-inset: 0` on the column.
- A note puts the icon and the text at the start of the row. A long note wraps under the start of its own text, with the icon beside the first line.
- A divider centers its text, at most 70% of the row wide, with a line on each side. The lines sit on the middle of the text's first line.
- In right-to-left text the row mirrors. Set `dir` on an element around the markers.

## Accessibility

The marker has no role and no live region: screen readers read its text in order with the messages around it. A divider with `level` is a heading the reader can jump to. Give date dividers a `level`, one below the transcript's own heading.

The icon is hidden from assistive technology, and `tone` changes the icon's color only, so the text has to name the state, as in "Connection lost".

A marker is not announced when it appears. When it carries news, such as a lost connection, also announce it through the `status` of a `MessageScroller`.

In forced colors a divider's lines are `CanvasText`.

## Styling hooks

- Root: `data-slot="marker"`, `data-variant`, `data-tone`, and `data-entering` while it fades in, in a `MessageScroller` with `motion`. The text is at the caption size in `--palta-color-content-secondary`.
- Icon: `data-slot="marker-icon"`, `aria-hidden`.
- Text: `data-slot="marker-content"`.
- The divider's lines are the root's `::before` and `::after`, 1px of `--palta-color-border-subtle`.
- `--palta-marker-inset`: the inline padding, read on the root.
