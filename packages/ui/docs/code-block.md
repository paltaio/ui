# CodeBlock

`CodeBlock` shows a block of code on a sunken surface, with the language in a header and a button that copies the code. Long lines scroll sideways, or wrap with `wrap`. The app highlights the code itself if it wants colors.

```js
import { CodeBlock } from '@paltaio/ui';
```

## Examples

```svelte
<CodeBlock code="bun add @paltaio/ui" language="sh" />
```

`wrap` for output that reads better wrapped than scrolled, such as log lines:

```svelte
<CodeBlock code={log} language="log" wrap />
```

Without a language, the copy button sits beside the first line, and `copy={false}` drops it:

```svelte
<CodeBlock code="systemctl restart backup.timer" />
<CodeBlock code={output} copy={false} />
```

`collapse` shows the first lines of long code and a button in the header that shows the rest:

```svelte
<CodeBlock code={source} language="ts" collapse={20} />
```

### Highlighted code

Pass the highlighted markup as children; the copy button still copies `code`. The `--palta-code-*` tokens hold syntax colors that pass 4.5:1 on the base, canvas, and card surfaces: `keyword`, `string`, `number`, `variable`, `function`, and `attr`.

```svelte
<CodeBlock code={source} language="ts">
	{@html highlighted}
</CodeBlock>

<style>
	:global(.token-keyword) {
		color: var(--palta-code-keyword);
	}
</style>
```

The children render inside the `<code>`, so the markup holds only the inline elements of the highlighted lines.

## Props

| Prop       | Type             | Default | Notes                                                                                                     |
| ---------- | ---------------- | ------- | --------------------------------------------------------------------------------------------------------- |
| `code`     | `string`         |         | Required. Copied by the button, and shown without children                                                |
| `language` | `string`         |         | Label in the header, and part of the name of the code                                                     |
| `wrap`     | `boolean`        | `false` | Wraps long lines instead of scrolling them                                                                |
| `copy`     | `boolean`        | `true`  | Shows the copy button                                                                                     |
| `collapse` | `number`         |         | Lines that show until the reader asks for the rest, rounded down; off unless a finite number of 1 or more |
| `children` | `Snippet`        |         | Highlighted markup, shown in place of `code`                                                              |
| `class`    | `ClassValue`     |         | Goes to the root, after `palta-code-block`                                                                |
| `ref`      | `HTMLDivElement` |         | Bindable. The root element                                                                                |

Renders a `<div>`, which gets the attributes it does not name, around a `<pre><code>`.

## Behavior

- The surface is `--palta-color-surface-base`, with a hairline edge, a lit lower edge, and the medium radius. The code is in the mono font and the terminal text color, with tabs 4 characters wide.
- Inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a ToolCall, a Question, a Callout or a bubble it draws no edge; its fill stays.
- The header holds the language in the caption size and the tertiary color, and a `CopyButton` at the end, small and ghost, with its corners following the block's corner on a fine pointer. A hairline divides the header from the code.
- Without a language, a block that does not collapse has only the copy button in its header, which sits at the end of the first line, beside the code and never over it. Without the copy button either, it has no header.
- On a coarse pointer, in a block that does not collapse, a header with a copy button is 44px tall with a language and 44px wide without one, with the button 8px from its end, so the button's 44px area stays off the code. The header of a block that collapses is 44px tall too, with or without a language, with the buttons 8px from its top and bottom and the last one 8px from its end.
- Long lines scroll sideways inside the `<pre>`, and the page never widens. With `wrap`, lines wrap at the edge and break anywhere when a word is longer than a line.
- Without `collapse` the `<pre>` has no height limit; the block is as tall as its code.
- With `collapse`, rounded down, code longer than `collapse` lines shows its first `collapse` lines, counted from the line breaks in `code`, and below them the start of the next lines under a fade, and a "Show all N lines" button sits in the header before the copy button, with or without a language. The button shows every line and becomes "Show fewer lines"; the height animates, and is instant with reduced motion. Nothing above the code moves. With `wrap` a wrapped line takes several of the shown lines. Collapsed code does not scroll sideways; long lines scroll once every line shows. The copy button copies all of `code`.

## Accessibility

While the code overflows the `<pre>` and every line shows, the `<pre>` is in the tab order with `role="region"`, so keyboard users can reach it and scroll it with the arrow keys. Its name is the `codeIn` message of `Config` with the language ("ts code"), or the `code` message ("Code") without one. Code that fits leaves it out of the tab order and unnamed. The focus ring shows inside its edge.

While collapsed, the code is not in the tab order and its hidden lines are still read by screen readers; the button has `aria-expanded` and `aria-controls`, and is named by the `showAllLines` message ("Show all {count} lines") or the `showFewerLines` message ("Show fewer lines").

The copy button is named by the `copy` message ("Copy") and announces the result; see `CopyButton`.

In forced colors the block has a `CanvasText` edge, except inside one of those boxes, and collapsed code ends at a line with no fade.

## Styling hooks

- `data-slot` on each part: `code-block`, `code-block-header`, `code-block-language`, `code-block-toggle`, `code-block-body` (around the `<pre>` while `collapse` is a finite number of 1 or more), `code-block-pre`, `code-block-code`, and `copy-button` on the button.
- Root: `data-language` with the language, `data-wrap` while `wrap` is set, `data-framed` while it sits inside a box and draws no edge, `data-collapsible` while `collapse` is on and the code has more lines than it shows, and `data-expanded` while a collapsible block shows every line.
