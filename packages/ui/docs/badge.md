# Badge

`Badge` is a short label or count, or a link when `href` is set: a 20px chip with 4px corners. `StatusBadge` shows a state with its glyph and its name, and can say why the state holds and offer the next step.

```js
import { Badge, StatusBadge } from '@paltaio/ui';
import { iconExternal, iconGit } from '@paltaio/ui/icons';
```

## Badge

```svelte
<Badge>12</Badge>
<Badge tone="danger">2</Badge>
<Badge variant="outline" icon={iconGit}>main</Badge>
<Badge href="/docs" iconEnd={iconExternal}>Open link</Badge>
```

| Prop      | Type                                                                                    | Default     | Notes                                                 |
| --------- | --------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------- |
| `tone`    | `'neutral' \| 'success' \| 'progress' \| 'info' \| 'warning' \| 'danger' \| 'disabled'` | `'neutral'` | The text and icon color                               |
| `variant` | `'soft' \| 'outline' \| 'ghost'`                                                        | `'soft'`    | `outline` has a ring and no fill; `ghost` has neither |
| `icon`    | icon data                                                                               |             | Shown before the children, decorative                 |
| `iconEnd` | icon data                                                                               |             | Shown after the children, decorative                  |
| `href`    | `string`                                                                                |             | Renders an `<a>`                                      |
| `ref`     | element                                                                                 |             | Bindable                                              |

A soft badge is filled with its tone's tint, such as `--palta-color-tone-info-tint`, with its text and icon in the tone's ink, such as `--palta-color-tone-info-ink`. `progress` takes the info tint and ink, and `neutral` and `disabled` the `--palta-color-tone-neutral-tint` with primary text, secondary for `disabled`. An outline badge has a `--palta-color-border-default` ring and no fill. In outline and ghost badges, `success`, `progress`, `info`, `warning` and `danger` color the text and the icon in their status color, such as `--palta-color-status-progress`, the info color. `neutral` text is in the primary color, or the secondary color in a ghost badge, and `disabled` text in the secondary color; both color only the icon with their status color. As a link, a badge fills on hover: a soft one steps its tint 10% toward its ink, the others take `--palta-color-control-fill-hover`. In forced colors a soft or outline badge has a `CanvasText` edge, and a hovered badge link a `Highlight` line inside its box.

Color does not carry meaning on its own: pair a status tone with text that names the state, or use `StatusBadge`. Counts use tabular numerals.

Styling hooks: `data-slot="badge"`, `data-tone`, `data-variant`.

## StatusBadge

```svelte
<StatusBadge status="progress">Running</StatusBadge>
<StatusBadge status="warning">Waiting</StatusBadge>
<StatusBadge status="neutral">Idle</StatusBadge>
<StatusBadge status="danger">Failed</StatusBadge>
<StatusBadge status="success">Done</StatusBadge>
<StatusBadge state="failed" reason="Exited with status 1">Failed</StatusBadge>
<StatusBadge variant="ghost" state="waiting">Queued</StatusBadge>
```

| Prop     | Type                                                                                    | Default | Notes                                                                                      |
| -------- | --------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------ |
| `status` | `'neutral' \| 'success' \| 'progress' \| 'info' \| 'warning' \| 'danger' \| 'disabled'` |         | Pass `status` or `state`                                                                   |
| `state`  | `'done' \| 'running' \| 'waiting' \| 'attention' \| 'failed' \| 'stopped'`              |         | Sets the tone and the glyph                                                                |
| `icon`   | icon data                                                                               |         | Replaces the status glyph                                                                  |
| `reason` | `string`                                                                                |         | Shown under the state on up to two lines; when they cut it, the whole text opens in a card |
| `action` | `Snippet`                                                                               |         | After the state and its reason: a link or a small button                                   |

The other `Badge` props apply too. The children are the state's name, in the app's words, such as "Queued" for `waiting`. In a soft badge they take the status's ink, such as `--palta-color-tone-info-ink`, and the primary color for `neutral`. In an outline badge they take the primary color. In a `disabled` badge and in every ghost badge they take the secondary color. The glyph carries the status color. Each status has one glyph, the same in `ListRow` and `Breadcrumb`:

| Status     | Glyph                    |
| ---------- | ------------------------ |
| `success`  | `iconStatusSuccessFill`  |
| `progress` | `iconStatusProgressFill` |
| `info`     | `iconStatusInfoFill`     |
| `warning`  | `iconStatusWarningFill`  |
| `danger`   | `iconStatusDangerFill`   |
| `neutral`  | `iconStatusNeutral`      |
| `disabled` | `iconStatusNeutral`      |

`state` names what the item is doing and sets both the tone and the glyph:

| State       | Tone       | Glyph                   |
| ----------- | ---------- | ----------------------- |
| `done`      | `success`  | `iconStatusSuccessFill` |
| `running`   | `progress` | `iconStatusRunning`     |
| `waiting`   | `info`     | `iconStatusWaitingFill` |
| `attention` | `warning`  | `iconStatusWarningFill` |
| `failed`    | `danger`   | `iconStatusFailedFill`  |
| `stopped`   | `neutral`  | `iconStatusStoppedFill` |

- `done`: finished as asked.
- `running`: working now.
- `waiting`: queued, or waiting for something.
- `attention`: paused, or needs someone.
- `failed`: ended without finishing, such as an error, a timeout or a lost worker.
- `stopped`: ended on purpose or not running, such as cancelled, closed or offline.

Apps map their own states onto the seven statuses: done and online onto `success`, in progress and updating onto `progress`, idle and offline onto `neutral`; or pass `state` for the six states above.

`variant="ghost"` is the style for logs and dense tables: the word at the size and line height of the text around it, beside a `--palta-icon-sm` glyph.

```svelte
<StatusBadge variant="ghost" status="danger">Error</StatusBadge>
```

### Reason and action

The reason sits under the state's word, on up to two lines. When the two lines cut the reason, it is a button: a press, keyboard focus or a pointer resting on it opens a card with the whole text, named after the state. A reason that fits is plain text, with no underline and no tab stop; it turns into a button and back as the space around it or its text changes, and stays a button while it holds focus or a card that is open or closing. On a coarse pointer a cut reason also takes taps over the bottom of the state's word, unless the state is a link, without changing its size. In a Table or another ScrollArea, keyboard focus on a reason or an action shown in part scrolls it fully into view. The card wraps a long reason at a set width. The action comes after the reason: a `Button variant="ghost" size="sm"`, or the same with `href` for a link. A StatusBadge with a reason or an action can hold a button or a link, so it never goes inside a link or a button.

With an action the group fills its column and its reason column, indent included, is at most 288px wide, without a reason too; for a state with a step and no reason, put the Button beside the StatusBadge. The actions of a column of badges start at one x when the column has room for the 288px column, the 12px gap and the widest action, or when the actions are the same width; in a narrower column each reason column takes what its own action leaves.

```svelte
<StatusBadge state="failed" reason="The install step exited with status 1.">
	Failed
	{#snippet action()}
		<Button variant="ghost" size="sm">Retry</Button>
	{/snippet}
</StatusBadge>
```

Styling hooks: the class `palta-status-badge` beside `palta-badge`, and the `Badge` hooks. With a reason or an action, the badge sits in a group: `data-slot="status-badge-group"` with the class `palta-status-badge-group`, its `data-variant`, `data-reason` while a reason shows and `data-action` while an action shows; the reason `data-slot="status-badge-reason"` with the class `palta-status-badge-reason`, a `<button>` while the two lines cut it or while it holds focus or a card that is open or closing, a `<span>` otherwise; the action `data-slot="status-badge-action"` with the class `palta-status-badge-action`.

## Tags, flags and states

A tag is a word people give an item, a `Badge`. A state is what the item is doing, a `StatusBadge`. A flag is a property that is on or off, such as pinned or locked, shown as an icon with a card that names it:

```svelte
<script>
	import { Button, HoverCard } from '@paltaio/ui';
	import { iconPin } from '@paltaio/ui/icons';
</script>

<HoverCard.Root>
	<HoverCard.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" size="sm" icon={iconPin} aria-label="Pinned" />
		{/snippet}
	</HoverCard.Trigger>
	<HoverCard.Content aria-label="Pinned" width="wide"
		>Pinned. Stays at the top of the list.</HoverCard.Content
	>
</HoverCard.Root>
```

Name the button and the card after the flag, and start the card's text with the flag's name. Each flag is a tab stop; show only the flags that matter for the list.
