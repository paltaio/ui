# Separator

`Separator` draws a 1px line between blocks of content, or between controls in a row. It is decorative by default; with `decorative={false}` it is a `separator` that screen readers announce.

```js
import { Button, ButtonGroup, Separator } from '@paltaio/ui';
import { iconBack, iconForward } from '@paltaio/ui/icons';
```

## Examples

Between sections:

```svelte
<section>General</section>
<Separator />
<section>Notifications</section>
```

In a row of text, where it takes the height of the row:

```svelte
<div style="display: flex; gap: 12px">
	<span>24 files</span>
	<Separator orientation="vertical" />
	<span>Updated 4 minutes ago</span>
</div>
```

Between two groups of controls, where it divides them for screen readers too:

```svelte
<div style="display: flex; gap: 8px">
	<ButtonGroup aria-label="Edit" variant="ghost">...</ButtonGroup>
	<Separator orientation="vertical" decorative={false} />
	<ButtonGroup aria-label="Zoom" variant="ghost">...</ButtonGroup>
</div>
```

Inside a `ButtonGroup`:

```svelte
<ButtonGroup aria-label="History">
	<Button icon={iconBack} aria-label="Back" />
	<Button icon={iconForward} aria-label="Forward" />
	<Separator orientation="vertical" />
	<Button>Today</Button>
</ButtonGroup>
```

## Props

| Prop          | Type                         | Default        | Notes                              |
| ------------- | ---------------------------- | -------------- | ---------------------------------- |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` |                                    |
| `decorative`  | `boolean`                    | `true`         | `false` renders `role="separator"` |
| `ref`         | `HTMLDivElement`             |                | Bindable                           |

## Layout

The separator renders an empty `<div>` that does not shrink in a flex row or column.

- Horizontal: 1px tall and as wide as its container, in block, flex column, and grid layouts.
- Vertical: 1px wide and as tall as its flex or grid row. In block layout it has no height of its own; give it a `block-size`.
- Inside a `ButtonGroup` it looks like the dividers between the group's buttons: inset from the top and bottom edges, in the text color of the group's variant.

## Accessibility

A decorative separator has no role, so assistive technology skips it. Leave it decorative when the layout around it already shows the grouping, such as headings over sections.

With `decorative={false}` it has `role="separator"`, and screen readers announce it between the content before and after it. A vertical one also gets `aria-orientation="vertical"`. It is not focusable and takes no keyboard input.

In forced colors the line is `CanvasText`.

## Styling hooks

`data-slot="separator"` and `data-orientation`. The line is the element's background, `--palta-color-border-subtle` by default.
