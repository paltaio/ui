# Icons

`Icon` renders an inline SVG from icon data; `@palta/ui/icons` exports the data for every icon by semantic name.

```js
import { Icon } from '@palta/ui';
import { iconDownload, icons } from '@palta/ui/icons';
```

```svelte
<Icon icon={iconDownload} />
<Icon icon={iconDownload} label="Download" />
```

| Prop    | Type      | Default | Notes                                                                                    |
| ------- | --------- | ------- | ---------------------------------------------------------------------------------------- |
| `icon`  | icon data |         | Required                                                                                 |
| `label` | `string`  |         | Accessible name. Without one the icon is decorative and hidden from assistive technology |

The icon is `1em` square and fills with `currentColor`, so it follows the surrounding font size and text color. A column or button sized to its content keeps room for the icon. Other attributes go to the `<svg>`.

## Icon data

`@palta/ui/icons` exports one `icon<Name>` per icon, such as `iconDownload` and `iconStatusDanger`, and `icons`, an object keyed by semantic name. Import single icons by name so a bundler keeps only those.

`@palta/ui/icons/manifest.json` lists the name, iconify id, viewBox, and file of every icon, and `@palta/ui/icons/svg/<name>.svg` holds each icon as a standalone SVG.

Status icons: `iconStatusSuccessFill`, `iconStatusProgressFill`, `iconStatusInfoFill`, `iconStatusWarningFill`, `iconStatusDangerFill` and `iconStatusNeutral`, the glyphs of `StatusBadge`. Outline: `iconStatusSuccess`, `iconStatusInfo`, `iconStatusWarning`, `iconStatusDanger`, `iconStatusDisabled` and `iconStatusDenied`.
