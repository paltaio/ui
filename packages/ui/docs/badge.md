# Badge

`Badge` is a short label or count, or a link when `href` is set. `StatusBadge` shows a state with its status color, icon, and name.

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

| Prop      | Type                                                                      | Default     | Notes                                                  |
| --------- | ------------------------------------------------------------------------- | ----------- | ------------------------------------------------------ |
| `tone`    | `'neutral' \| 'success' \| 'info' \| 'warning' \| 'danger' \| 'disabled'` | `'neutral'` | The theme's status colors                              |
| `variant` | `'soft' \| 'outline' \| 'ghost'`                                          | `'soft'`    | `outline` has an edge and no fill; `ghost` has neither |
| `icon`    | icon data                                                                 |             | Shown before the children, decorative                  |
| `iconEnd` | icon data                                                                 |             | Shown after the children, decorative                   |
| `href`    | `string`                                                                  |             | Renders an `<a>`                                       |
| `ref`     | element                                                                   |             | Bindable                                               |

Color does not carry meaning on its own: pair a status tone with text that names the state, or use `StatusBadge`. Counts use tabular numerals.

Styling hooks: `data-slot="badge"`, `data-tone`, `data-variant`.

## StatusBadge

```svelte
<StatusBadge status="info">Running</StatusBadge>
<StatusBadge status="warning">Waiting</StatusBadge>
<StatusBadge status="neutral">Idle</StatusBadge>
<StatusBadge status="danger">Failed</StatusBadge>
<StatusBadge status="success">Done</StatusBadge>
```

| Prop     | Type                                                                      | Default | Notes                    |
| -------- | ------------------------------------------------------------------------- | ------- | ------------------------ |
| `status` | `'neutral' \| 'success' \| 'info' \| 'warning' \| 'danger' \| 'disabled'` |         | Required                 |
| `icon`   | icon data                                                                 |         | Replaces the status icon |

The other `Badge` props apply too. The children are the state's name. Apps map their own states onto the six statuses.
