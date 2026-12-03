# Prose

`Prose` styles rendered markdown and other plain HTML for reading: paragraphs, headings, lists, links, inline code, code blocks, quotes, rules, tables, and images. It is tuned for chat answers, with tight spacing and small heading steps. `size="document"` is for long-form pages such as documentation: a larger body, a page title above three section heading sizes, and a reading width. The app renders the markdown to HTML; `Prose` only styles it.

```js
import { CodeBlock, Prose } from '@paltaio/ui';
```

## Examples

Render the HTML from a markdown renderer inside it. Sanitize HTML that comes from a model or a user before rendering it:

```svelte
<Prose>
	{@html html}
</Prose>
```

At `default` and `small` the app sets the width of the column:

```svelte
<Prose style="max-inline-size: 70ch">
	{@html html}
</Prose>
```

`size="small"` for dense views, such as a side panel:

```svelte
<Prose size="small">
	{@html html}
</Prose>
```

`size="document"` for a documentation page or a guide:

```svelte
<Prose size="document">
	{@html html}
</Prose>
```

At `document` the root is at most the reading width, 544px. For a column the app sets, drop the limit:

```svelte
<Prose size="document" style="--palta-prose-measure: none">
	{@html html}
</Prose>
```

### Code blocks

A bare `<pre><code>` from the renderer takes the surface and type of a `CodeBlock`, without a header. For a language label and a copy button, render each fenced code block as a `CodeBlock` between the HTML parts:

```svelte
<Prose>
	{#each parts as part, index (index)}
		{#if part.kind === 'html'}
			{@html part.html}
		{:else}
			<CodeBlock code={part.code} language={part.language} />
		{/if}
	{/each}
</Prose>
```

Elements with a `data-slot`, which the library's components render, keep their own styles inside `Prose`.

## Props

| Prop       | Type                                 | Default     | Notes                                  |
| ---------- | ------------------------------------ | ----------- | -------------------------------------- |
| `size`     | `'default' \| 'small' \| 'document'` | `'default'` | Text size and heading steps, see below |
| `class`    | `ClassValue`                         |             | Goes to the root, after `palta-prose`  |
| `children` | `Snippet`                            |             | The content                            |
| `ref`      | `HTMLDivElement`                     |             | Bindable                               |

Renders a `<div>`, which gets the attributes it does not name.

## Behavior

- Text: the body size and line height at `default`, the small size at `small`. Long words and URLs break anywhere rather than widen the column.
- Spacing: each block starts `--palta-space-3` below the one before it (`--palta-space-2` at `small`). A heading starts `--palta-space-5` below the block before it (`--palta-space-4` at `small`), and the block after a heading starts `--palta-space-2` below it. The first block has no space above it and the last none below.
- Headings: `h1` in the title size and `h2` in the heading size; `h3` to `h6` in the body size, all in the strong weight and the primary color. At `small`, `h1` is in the heading size and `h2` in the body size.
- Lists: indented by `--palta-space-5`, with the markers in the tertiary color and the numbers of an ordered list in tabular digits. A nested list starts `--palta-space-1` below its item's text, and items are `--palta-space-1` apart.
- Links: in `--palta-color-link`, with a thin, faint underline that turns to the full link color on hover and on keyboard focus, and the focus ring 2px outside the text.
- Inline code: on a raised chip with a lit top edge, in the mono font at 0.9 times the text around it.
- `pre`: the sunken surface, lit lower edge, radius, mono font, and terminal text color of a `CodeBlock`. Long lines scroll sideways. Inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a ToolCall, a Question, a Callout or a bubble, a bare `pre` draws no edge; its fill stays.
- `blockquote`: indented, in the secondary color, with a 2px edge in `--palta-color-border-default` at the start.
- `hr`: a 1px line in `--palta-color-border-strong` that fades out toward both ends.
- Tables: a hairline under the header and between rows, the header cells in the secondary color and the medium weight, and every cell in tabular digits. The `align` attribute a markdown renderer puts on cells applies. A table wider than the column scrolls sideways inside its own box; no wrapper is needed. Each cell is at least 6em wide, and header text stays on one line, so a squeezed table wraps long text but keeps short values such as dates and names whole.
- Images and videos: at most as wide as the column, with their aspect ratio kept.
- At `document` the text is 16px on 26px lines and the root is at most `--palta-measure-prose` (544px) wide, through `--palta-prose-measure`. Blocks are `--palta-space-4` apart. Section headings take three sizes, 24, 20 and 18px, starting at h2, or at h3 when the content has no h2, as from a renderer that moves headings down a level; h1 is 28px; the next level is the text size (16px) in the strong weight and h6 is in the secondary color. A top-level section heading starts `--palta-space-12` below the block before it, the next level `--palta-space-8`, lower ones `--palta-space-6`, and the block after a heading `--palta-space-3` below it. List items, and a nested list below its item's text, are `--palta-space-2` apart, table text is 14px on 20px lines, and inline code is the mono font at 0.875 times the text on the well fill, with no edge.

## Accessibility

A table or `pre` whose content overflows is in the tab order, so the keyboard can scroll it, and it leaves the order once its content fits again. `Prose` watches its content for changes, so this holds while an answer streams in. A `tabindex` already in the content stays as it is. The scrolling `pre` shows the focus ring inside its edge.

Headings keep their level from the markdown. In a chat transcript, start the answer's headings below the level of the transcript's own headings when the renderer allows it.

In forced colors a bare `pre` has a `CanvasText` edge, except inside a box (see Behavior), inline code has one at `default` and `small` and reads by its mono font at `document`, and an `hr` is a `CanvasText` line.

## Styling hooks

- `data-slot="prose"`, `data-size`, and `data-framed` while it sits inside a box, on the root.
- Every rule is in `@layer palta.components` and its selector is wrapped in `:where()`, so it has no specificity apart from the `::marker` pseudo-element of the list marker rules, and any rule of the app overrides it.
- Custom properties on the root: `--palta-prose-gap` (space between blocks), `--palta-prose-heading-gap` (space above a heading; at `document` only above headings below the second section tier, as the h1 and the first two tiers take fixed space), `--palta-prose-h1-size`, `--palta-prose-h1-leading`, `--palta-prose-h2-size` and `--palta-prose-h2-leading` (the h2; at `document` the top section tier, which is the h3 when the content has no h2), and `--palta-prose-measure` (the widest the root grows at `document`, a length or `none`).
