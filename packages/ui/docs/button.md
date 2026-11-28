# Button

`Button` renders a `<button type="button">`, or an `<a>` when `href` is set. `ButtonGroup` joins buttons into one control.

```js
import { Button, ButtonGroup } from '@paltaio/ui';
import { iconBack, iconDown, iconEdit, iconForward } from '@paltaio/ui/icons';
```

## Button

```svelte
<Button>Cancel</Button>
<Button variant="primary">Save</Button>
<Button variant="primary" icon={iconEdit}>Edit</Button>
<Button icon={iconEdit} aria-label="Edit" />
<Button href="/settings">Settings</Button>
<Button variant="primary" loading>Save</Button>
```

| Prop                    | Type                                                          | Default     | Notes                                                        |
| ----------------------- | ------------------------------------------------------------- | ----------- | ------------------------------------------------------------ |
| `variant`               | `'primary' \| 'soft' \| 'ghost' \| 'danger' \| 'danger-soft'` | `'soft'`    | Inside a `ButtonGroup`, the group's variant applies instead  |
| `size`                  | `'sm' \| 'md'`                                                | `'md'`      | 28px and 32px tall. Inside a group, the group's size applies |
| `icon`                  | icon data or `Snippet`                                        |             | Shown before the children                                    |
| `disabled`              | `boolean`                                                     | `false`     |                                                              |
| `focusableWhenDisabled` | `boolean`                                                     | `false`     | Keeps a disabled button in the tab order, see Disabled       |
| `loading`               | `boolean`                                                     | `false`     | See below                                                    |
| `loadingLabel`          | `string`                                                      | `'Loading'` | Description while loading, from the `loading` message        |
| `href`                  | `string`                                                      |             | Renders an `<a>`                                             |
| `type`                  | `'button' \| 'submit' \| 'reset'`                             | `'button'`  |                                                              |
| `ref`                   | element                                                       |             | Bindable                                                     |

Variants: `primary` for the one main action of a view, `soft` for everything else, `ghost` for toolbars and dense rows, `danger` for destructive actions. A `danger` button, and a danger `ButtonGroup`, is filled with `--palta-color-tone-danger-solid` under the `--palta-color-sheen-*` sheen, with `--palta-color-tone-danger-on-solid` text and `--palta-shadow-solid`, as a primary one is. Under a hovering pointer and while pressed it is `--palta-color-tone-danger-solid-hover`, 12% toward the primary text color, as a primary button keeps its hover fill when pressed.

`danger-soft` is a soft button with its text and icon in `--palta-color-tone-danger-ink-muted`, for a destructive action that stays on the page, such as Delete in a row. Keep `danger` for the button that confirms it. In a soft `Callout` a `danger-soft` Button is drawn in the callout's ink, as a soft one is.

In forced colors every variant but `ghost` has a `CanvasText` edge, `GrayText` when disabled; a hovered button that is not disabled or loading shows a `Highlight` line inside its box, and the focus ring is `CanvasText`, in place of the edge. A disabled button's text is `GrayText`.

### Icon only

With `icon` and no children the button is square, and it needs `aria-label` or `aria-labelledby`. In development a missing name logs a warning. A snippet `icon`, such as a decorative `Avatar` at `size="sm"`, sets its own size.

### Loading

`loading` shows a spinner, sets `aria-busy`, adds `loadingLabel` to the accessible description, and ignores clicks and form submission while keeping focus. The spinner takes the place of the icon, or sits over the label when there is no icon, so the width stays the same. A loading or disabled link drops its `href`; a disabled link also leaves the tab order unless `focusableWhenDisabled` is set.

### Disabled

A disabled `<button>` has the native `disabled` attribute and leaves the tab order. With `focusableWhenDisabled` it has `aria-disabled="true"` instead: it stays in the tab order and keeps focus when it turns disabled, as a paging button does on the last page. Its clicks still reach listeners on its ancestors, with `defaultPrevented` set, so an ancestor that acts on clicks checks `event.defaultPrevented`; the button's own `onclick` is not called and a form is not submitted. A disabled link with `focusableWhenDisabled` keeps `tabindex="0"`.

### Opening a menu or dialog

A button with `aria-haspopup` and `aria-expanded="true"`, as `DropdownMenu.Trigger` and `Dialog.Trigger` set them through `child`, keeps its pressed fill while the menu or dialog is open, without the press's scale. A `soft` button takes its hover fill instead, with the pressed shadow.

### Hit area

Under a coarse pointer a Button takes taps over at least 44px each way, centered on its box, without changing its size or layout. Under a fine pointer it takes clicks on its box, or over 24px on an axis where the box is smaller. A `<span data-slot="button-hit">` inside the button draws nothing and takes the taps, so `::before` and `::after` stay free. Where two areas meet, the later button takes the overlap. Keep 8px between small buttons and 6px between medium ones so no area covers another button; 16px and 12px give each its full 44px. A Button closer than that to another button, a tab, a link or any other target needs `--palta-button-hit-inline` or `--palta-button-hit-block` on it: the area's size on that axis, `0px` for the box. An ancestor that clips, such as a table cell, cuts the area.

### Styling hooks

`data-slot="button"`, `data-variant`, `data-size`, and, when they apply, `data-disabled`, `data-loading`, and `data-icon-only`. The hit area is `data-slot="button-hit"`, sized by `--palta-button-hit-inline` and `--palta-button-hit-block`.

## ButtonGroup

```svelte
<ButtonGroup aria-label="History">
	<Button icon={iconBack} aria-label="Back" />
	<Button>Today</Button>
	<Button icon={iconForward} aria-label="Forward" />
</ButtonGroup>

<ButtonGroup aria-label="Deploy" variant="primary">
	<Button>Deploy</Button>
	<Button icon={iconDown} aria-label="More deploy options" />
</ButtonGroup>
```

| Prop      | Type                                         | Default  | Notes                          |
| --------- | -------------------------------------------- | -------- | ------------------------------ |
| `variant` | `'primary' \| 'soft' \| 'ghost' \| 'danger'` | `'soft'` | Applies to every button inside |
| `size`    | `'sm' \| 'md'`                               | `'md'`   | Applies to every button inside |
| `ref`     | `HTMLDivElement`                             |          | Bindable                       |

The group renders `role="group"`; give it an `aria-label` naming what the buttons act on. The group draws the fill, the outline, and the shadow, and the buttons inside are transparent segments with dividers between them. A hovered or pressed segment, or one whose menu is open, shows a tint inside the group's edge and keeps its size. Keyboard focus draws the focus ring 2px inside the focused segment, above its neighbors, and hides the dividers and any `Separator` beside it. In a `primary` or `danger` group the ring takes the text color.

In forced colors a group other than `ghost` has one `CanvasText` edge around its buttons; in every group the dividers are `CanvasText`, and a hovered segment shows a `Highlight` line inside its box.

Segments take taps 44px tall on a coarse pointer and keep their own width.
