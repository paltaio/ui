# Badge

`Badge` is a short label or count, or a link when `href` is set: a 20px chip with 4px corners. `StatusBadge` shows a state with its status glyph and its name.

```js
import { Badge, StatusBadge } from '@palta/ui';
import { iconExternal, iconGit } from '@palta/ui/icons';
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

A soft badge is filled with its tone's chip, `--palta-color-chip-info` for `info` and `progress` and `--palta-color-chip-neutral` for `neutral` and `disabled`, with a lit top edge and a `--palta-color-chip-edge` ring; an outline badge has a ring alone. `success`, `progress`, `info`, `warning` and `danger` color the text and the icon in their status color, such as `--palta-color-status-progress`, which the themes set to the info color. `neutral` text is in the primary color, or the secondary color in a ghost badge, and `disabled` text in the secondary color; both color only the icon with their status color. As a link, a badge fills on hover, a soft one with `--palta-color-chip-hover`.

Color does not carry meaning on its own: pair a status tone with text that names the state, or use `StatusBadge`. Counts use tabular numerals.

Styling hooks: `data-slot="badge"`, `data-tone`, `data-variant`.

## StatusBadge

```svelte
<StatusBadge status="progress">Running</StatusBadge>
<StatusBadge status="warning">Waiting</StatusBadge>
<StatusBadge status="neutral">Idle</StatusBadge>
<StatusBadge status="danger">Failed</StatusBadge>
<StatusBadge status="success">Done</StatusBadge>
```

| Prop     | Type                                                                                    | Default | Notes                     |
| -------- | --------------------------------------------------------------------------------------- | ------- | ------------------------- |
| `status` | `'neutral' \| 'success' \| 'progress' \| 'info' \| 'warning' \| 'danger' \| 'disabled'` |         | Required                  |
| `icon`   | icon data                                                                               |         | Replaces the status glyph |

The other `Badge` props apply too. The children are the state's name. In a soft badge they take the status's chip word color, such as `--palta-color-chip-word-info`, and the primary color for `neutral`. In an outline badge they take the primary color. In a `disabled` badge and in every ghost badge they take the secondary color. The glyph carries the status color. Each status has one glyph, the same in `ListRow` and `Breadcrumb`:

| Status     | Glyph                    |
| ---------- | ------------------------ |
| `success`  | `iconStatusSuccessFill`  |
| `progress` | `iconStatusProgressFill` |
| `info`     | `iconStatusInfoFill`     |
| `warning`  | `iconStatusWarningFill`  |
| `danger`   | `iconStatusDangerFill`   |
| `neutral`  | `iconStatusNeutral`      |
| `disabled` | `iconStatusNeutral`      |

Apps map their own states onto the seven statuses: done and online onto `success`, in progress and updating onto `progress`, idle and offline onto `neutral`.

`variant="ghost"` is the style for logs and dense tables: the word at the size and line height of the text around it, beside a `--palta-icon-sm` glyph.

```svelte
<StatusBadge variant="ghost" status="danger">Error</StatusBadge>
```

Styling hooks: the class `palta-status-badge` beside `palta-badge`, and the `Badge` hooks.
