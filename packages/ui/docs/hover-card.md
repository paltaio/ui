# HoverCard

`HoverCard` explains a term or a value next to it: a word in running text, a value in a table cell, a column header, a status badge, a page title. The term is a button that reads as part of the text around it. A mouse resting on it, keyboard focus on it, or a press opens a card below it, which can hold plain text or rich content with links. The card is a non-modal dialog. Its parts are `HoverCard.Root`, `HoverCard.Trigger`, and `HoverCard.Content`.

```js
import { HoverCard, Prose, StatusBadge } from '@paltaio/ui';
```

## Examples

A term in running text. The trigger's text names it, and the card needs a name of its own:

```svelte
<p>
	Each backup keeps its copies for the <HoverCard.Root
		><HoverCard.Trigger>retention window</HoverCard.Trigger><HoverCard.Content
			aria-label="Retention window"
			>How long a copy stays on fast storage before it moves.</HoverCard.Content
		></HoverCard.Root
	>, then moves them to cold storage.
</p>
```

White space between the trigger and the content renders as a space after the term, so leave none there when punctuation follows it.

Rich content goes in a `Prose`, which spaces paragraphs, lists, and code blocks and styles links. `width="wide"` makes room for code or a list of links:

```svelte
<HoverCard.Root>
	<HoverCard.Trigger><code>backup.json</code></HoverCard.Trigger>
	<HoverCard.Content aria-label="backup.json" width="wide">
		<Prose size="small">
			<p>Sets how many copies to keep and when runs start.</p>
			<p><a href="#fields">Field reference</a>, <a href="#examples">Examples</a></p>
		</Prose>
	</HoverCard.Content>
</HoverCard.Root>
```

A badge as the term. Without the underline, the trigger keeps the look of what it holds, and a class puts it where the badge sits on its own:

```svelte
<HoverCard.Root>
	<HoverCard.Trigger underline={false} class="badge-term">
		<StatusBadge status="warning">Read only</StatusBadge>
	</HoverCard.Trigger>
	<HoverCard.Content aria-label="Read only">
		Only the owner can change this backup. Others can view and restore it.
	</HoverCard.Content>
</HoverCard.Root>

<style>
	:global(.badge-term) {
		display: inline-flex;
		vertical-align: middle;
	}
</style>
```

A symbol as the term needs an `aria-label`:

```svelte
Max copies: <HoverCard.Root>
	<HoverCard.Trigger aria-label="No limit">-</HoverCard.Trigger>
	<HoverCard.Content aria-label="Max copies">
		No limit is set. Copies are kept until they expire.
	</HoverCard.Content>
</HoverCard.Root>
```

## Help beside a title

A help button beside a page title or a column heading is a `HoverCard` whose trigger is a ghost `sm` icon `Button`, rendered through the trigger's `child` snippet. Name the button after its subject, such as "About runs", and the card after the subject itself. Keep the text to about 40 words, with at most one link to more:

```svelte
<script lang="ts">
	import { Button, HoverCard, PageHeader, Prose } from '@paltaio/ui';
	import { iconQuestion } from '@paltaio/ui/icons';
</script>

<PageHeader title="Runs">
	{#snippet help()}
		<HoverCard.Root>
			<HoverCard.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="sm"
						icon={iconQuestion}
						aria-label="About runs"
					/>
				{/snippet}
			</HoverCard.Trigger>
			<HoverCard.Content aria-label="Runs">
				<Prose size="small">
					<p>
						A run is one execution of a pipeline. Its log, requests and artifacts stay for 30 days.
					</p>
					<p><a href="/docs/runs">Read more</a></p>
				</Prose>
			</HoverCard.Content>
		</HoverCard.Root>
	{/snippet}
</PageHeader>
```

The button keeps Button's look and focus ring, and shows Button's open fill while the card is open. Focusing the button reads the card's text after its name.

Beside a column heading, put the text and the button in an element that lines them up, with a gap that keeps the button's focus ring off the text:

```svelte
<Table.Head>
	<span class="head">
		Scope
		<HoverCard.Root>
			<HoverCard.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="sm"
						icon={iconQuestion}
						aria-label="About scope"
					/>
				{/snippet}
			</HoverCard.Trigger>
			<HoverCard.Content aria-label="Scope">
				The projects a key can reach, and whether it can change them or only read.
			</HoverCard.Content>
		</HoverCard.Root>
	</span>
</Table.Head>

<style>
	.head {
		display: inline-flex;
		align-items: center;
		gap: calc(var(--palta-focus-width) + var(--palta-focus-offset));
	}
</style>
```

## HoverCard.Root

Renders no element.

| Prop           | Type                      | Default | Notes                                    |
| -------------- | ------------------------- | ------- | ---------------------------------------- |
| `onOpenChange` | `(open: boolean) => void` |         | Called once for each open and each close |

The card opens and closes only from the user's input; there is no `open` prop.

## HoverCard.Trigger

| Prop        | Type                   | Default | Notes                                                                        |
| ----------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `underline` | `boolean`              | `true`  | Draws the dotted underline                                                   |
| `child`     | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`       | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

Renders a `<button type="button">` with the font, color, line height, letter and word spacing, case, and text shadow of its parent, and no margin, padding, border, or fill. It has a small radius, so its focus ring follows the text, a `help` cursor, and a dotted underline that turns solid in the accent color on hover and while the card is open. In forced colors the underline is the text color, dotted or solid as above. A term of several words moves to the next line whole. Restyle it through `class`, such as a muted color or a code font. Other attributes go to the button; an `aria-describedby` of yours follows the card's id.

`props` holds `aria-haspopup`, `aria-expanded`, `aria-controls`, `aria-describedby`, `data-state`, and an attachment that adds the listeners. Spread it onto a `<button>`, or a component that renders one, so Enter and Space work. A click handler on it that calls `event.preventDefault()` cancels only the press, so a click on a loading or disabled `Button` opens nothing, and a loading one still opens the card on hover and keyboard focus.

A trigger inside a `<label>` opens its card on a click and leaves the labelled control alone.

## HoverCard.Content

| Prop                            | Type                    | Default    | Notes                                                   |
| ------------------------------- | ----------------------- | ---------- | ------------------------------------------------------- |
| `aria-label`, `aria-labelledby` | `string`                |            | The card's name; one of the two is required             |
| `width`                         | `'narrow' \| 'wide'`    | `'narrow'` | `narrow` wraps at 256px, `wide` at 320px                |
| `to`                            | `HTMLElement \| string` |            | Element, or selector, the content renders at the end of |
| `ref`                           | `HTMLDivElement`        |            | Bindable                                                |

Renders a `<div role="dialog">` while the card is open or closing, and nothing while it is closed. Without `to`, it renders at the end of the open `Dialog.Content` it is in, so it shows above the dialog's backdrop, or else at the end of `document.body`. Content rendered into `document.body` takes the theme, font, and direction of the page; set `to` to an element inside a `data-theme` or `dir` subtree to keep that subtree's. Attributes it does not name, such as `class` and `style`, go to the `<div>`.

The card opens 6px below the trigger, at its start edge, which follows the direction set on `Config`. It stays 8px inside the viewport: it flips above when there is no room below, shifts along its side, and scrolls inside when it is taller than the room it has. It is as wide as its text up to its width, and never wider than the viewport less 16px. A long unbroken string breaks anywhere. Paragraphs, headings, and list items in the card wrap so that the last line does not hold one word alone where the browser has `text-wrap: pretty` or `balance`; put text set straight into the card in a `<p>`. Text is `--palta-text-small`.

The card fades in and grows a little out of the trigger's side as it opens, and closing reverses it, faster, while the closing card takes no presses. Under reduced motion both are instant. Closing content runs the empty `palta-list-exit` animation for as long as it closes, and leaves the DOM when it ends. An `animation` set on the content replaces it, and closed content then stays in the DOM: on `[data-state='closed']`, add `palta-list-exit` to your list with the closing duration.

## Opening and closing

| Input                                         | Result                                                                       |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| A mouse or pen resting on the trigger         | Opens the card after 250ms                                                   |
| The pointer leaving the trigger and the card  | Closes the card after 150ms; coming back within that keeps it                |
| A click, a tap, Enter or Space on the trigger | Opens the card pinned; on an open card, pins it; on a pinned card, closes it |
| A press inside the card                       | Pins it                                                                      |
| A touch held on the trigger                   | Nothing until the tap ends                                                   |

A pinned card stays open when the pointer leaves. So does a card with focus inside it, or with keyboard focus on its trigger. Opening a card closes any other open card, except the one it is nested in.

The trigger takes the pointer on its text, as a link in a sentence does. As the only element in a `Table.Cell` or `Table.Head` it takes clicks 24px each way, and 44px on a coarse pointer, cut by the cell. For a trigger on its own, use a small icon `Button` (`child`), which takes a Button's area.

## Keyboard and focus

| Key or action                           | Result                                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------------------------- |
| Tab or Shift+Tab onto the trigger       | Opens the card at once and leaves focus on the trigger                                   |
| Tab on the trigger of an open card      | Moves focus to the card's first link or control; with none, moves on and closes the card |
| Shift+Tab from the card's first element | Moves focus to the trigger and leaves the card open                                      |
| Tab past the card's last element        | Moves on from the trigger and closes the card                                            |
| Escape                                  | Closes the card; focus inside it goes to the trigger, focus elsewhere stays              |
| Focus moved outside                     | Closes the card; focus stays where it went                                               |
| A press outside                         | Closes the card; focus goes where the press puts it                                      |

When a script moves focus to the trigger, the card opens if the browser shows that focus as keyboard focus, which it does after a key press and not after a pointer press. So a dialog closed from the keyboard that returns focus to a trigger opens its card. In a dialog or a `Popover` whose first focusable element is a trigger, put `autofocus` on another element, or opening it from the keyboard opens the card with it.

The card renders at the end of the page or the dialog, so when the trigger is the last tab stop before it, Tab past the card's last element comes back to the card. A pointer that leaves the card for a `Tooltip` or another `HoverCard` opened in it, then leaves that for the page, leaves the card open until the pointer next passes over the trigger or the card, a press, focus leaving, or Escape.

## Nesting

A `Tooltip`, `Popover`, `Select`, or `DropdownMenu` opened from inside the card counts as part of it: pressing or focusing inside them leaves the card open, and Escape closes the innermost one first. Inside a `Dialog`, Escape and a press on the backdrop close only the card.

## Accessibility

The trigger is named by its text, or by an `aria-label` for a symbol. It has `aria-haspopup="dialog"` and `aria-expanded`; `aria-controls` points at the card while it is in the DOM, and `aria-describedby` while it is open, so a screen reader reads the card's text after the trigger's name. The card has `role="dialog"` and the name you give it. A card with only text adds no tab stop.

## Styling hooks

- Trigger: `data-slot="hover-card-trigger"`, `data-state` (`open` or `closed`), and `data-underline` while `underline` is on.
- Content: `data-slot="hover-card-content"`, `data-state`, `data-side` and `data-align` with the placement after flipping, and `data-width`. It is on `--palta-color-surface-overlay` with `--palta-shadow-popover` and `--palta-radius-lg`, has `--palta-space-3` of padding, and stacks at `--palta-layer-popover`. In forced colors it has a 1px `CanvasText` edge inside its box. It is a box for what it holds: a `Table` in it is plain, with its sticky header on the hover card's fill and its rows inside the padding, and a `Callout`, a `CodeBlock` or a bare `Prose` `pre` in it draws no edge; its fill stays. A bubble in it draws no edge and takes a `CodeBlock`'s fill.
