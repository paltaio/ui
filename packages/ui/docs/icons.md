# Icons

`Icon` renders an inline SVG from icon data; `@paltaio/ui/icons` exports the data for every icon by semantic name.

```js
import { Icon } from '@paltaio/ui';
import { iconDownload, icons } from '@paltaio/ui/icons';
```

```svelte
<Icon icon={iconDownload} />
<Icon icon={iconDownload} label="Download" />
```

| Prop    | Type      | Default | Notes                                                                                    |
| ------- | --------- | ------- | ---------------------------------------------------------------------------------------- |
| `icon`  | icon data |         | Required                                                                                 |
| `label` | `string`  |         | Accessible name. Without one the icon is decorative and hidden from assistive technology |

The icon is `1em` square and fills with `currentColor`, so it follows the surrounding font size and text color. A column or button sized to its content keeps room for the icon. Other attributes go to the `<svg>`. In forced colors an icon takes the forced text color, also when a color is set on the icon itself; a system color set on it stays.

## Icon data

`@paltaio/ui/icons` exports one `icon<Name>` per icon, such as `iconDownload` and `iconStatusDanger`, and `icons`, an object keyed by semantic name. Import single icons by name so a bundler keeps only those.

`@paltaio/ui/icons/manifest.json` lists the name, iconify id, viewBox, and file of every icon, and `@paltaio/ui/icons/svg/<name>.svg` holds each icon as a standalone SVG.

Status icons: `iconStatusSuccessFill`, `iconStatusProgressFill`, `iconStatusInfoFill`, `iconStatusWarningFill`, `iconStatusDangerFill` and `iconStatusNeutral`, the glyphs of `StatusBadge`'s statuses, and `iconStatusRunning`, `iconStatusWaitingFill`, `iconStatusFailedFill` and `iconStatusStoppedFill`, the glyphs of its states. Outline: `iconStatusSuccess`, `iconStatusInfo`, `iconStatusWarning`, `iconStatusDanger`, `iconStatusDisabled` and `iconStatusDenied`.
