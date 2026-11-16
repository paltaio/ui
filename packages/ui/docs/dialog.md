# Dialog

`Dialog` opens a window over the page for a task that needs the user's attention before they go back to the page, such as a settings form; with `side` it is a sheet that slides in from an edge of the viewport, such as navigation on a phone. Its parts are `Dialog.Root`, `Dialog.Trigger`, `Dialog.Content`, `Dialog.Title`, `Dialog.Description`, and `Dialog.Close`.

```js
import { Button, Dialog, Textarea } from '@paltaio/ui';
import { iconClose } from '@paltaio/ui/icons';
```

## Examples

`Dialog.Trigger` renders a `<button>`. To open the dialog from a `Button`, render it from the `child` snippet and spread `props` onto it. `Dialog.Close` takes a `child` snippet the same way:

```svelte
<Dialog.Root>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props}>Group settings</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content>
		<Dialog.Title>Group settings</Dialog.Title>
		<Dialog.Description>Applies to the 6 hosts in the group.</Dialog.Description>
		<label>Name <input name="name" /></label>
		<div class="actions">
			<Dialog.Close>
				{#snippet child({ props })}
					<Button {...props}>Cancel</Button>
				{/snippet}
			</Dialog.Close>
			<Button variant="primary" onclick={save}>Save</Button>
		</div>
	</Dialog.Content>
</Dialog.Root>
```

A close button with an icon goes last in the content, so focus starts on the first field, and CSS places it in the corner. The content is its containing block. Padding at the end of the title keeps a long title clear of the button:

```svelte
<Dialog.Content>
	<Dialog.Title style="padding-inline-end: var(--palta-space-8)">Group settings</Dialog.Title>
	<label>Name <input name="name" /></label>
	<div class="corner">
		<Dialog.Close>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="sm" icon={iconClose} aria-label="Close" />
			{/snippet}
		</Dialog.Close>
	</div>
</Dialog.Content>

<style>
	.corner {
		position: absolute;
		inset-block-start: var(--palta-space-4);
		inset-inline-end: var(--palta-space-4);
	}
</style>
```

Content taller than the viewport scrolls inside the dialog. To keep a header and buttons in view, give the content a height and put a `ScrollArea` between them; the content is a flex column, so the scroll area takes the height left:

```svelte
<Dialog.Content style="block-size: 32rem">
	<Dialog.Title>Update policy</Dialog.Title>
	<ScrollArea style="flex: 1 1 auto" label="Policy">...</ScrollArea>
	<div class="actions">...</div>
</Dialog.Content>
```

A sheet from the start edge, which is the left in a left-to-right page and the right in a right-to-left one:

```svelte
<Dialog.Root>
	<Dialog.Trigger>...</Dialog.Trigger>
	<Dialog.Content side="start">
		<Dialog.Title>Navigation</Dialog.Title>
		<nav aria-label="Sections">...</nav>
	</Dialog.Content>
</Dialog.Root>
```

A bottom sheet with a grab bar, such as a panel of tabs on a phone. A swipe down closes it, as it closes a sheet on any edge:

```svelte
<Dialog.Content side="bottom" handle style="block-size: 36rem">
	<Dialog.Title>Deploy 4.18.2</Dialog.Title>
	<Tabs.Root value="files" style="flex: 1 1 auto; min-block-size: 0">...</Tabs.Root>
</Dialog.Content>
```

Open state you control, and a dialog that a press on the backdrop leaves open:

```svelte
<script>
	let open = $state(false);
	let draft = $state('');

	function clearOnClose(value) {
		if (!value) draft = '';
	}
</script>

<Dialog.Root bind:open onOpenChange={clearOnClose}>
	<Dialog.Content interactOutsideBehavior="ignore">
		<Textarea bind:value={draft} aria-label="Message" />
		...
	</Dialog.Content>
</Dialog.Root>
```

A different timing for one dialog:

```svelte
<Dialog.Content duration={400} easing="cubic-bezier(0.05, 0.7, 0.1, 1)">...</Dialog.Content>
```

## Dialog.Root

Renders no element.

| Prop           | Type                      | Default | Notes                                                                                                                       |
| -------------- | ------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------- |
| `open`         | `boolean`                 | `false` | Bindable                                                                                                                    |
| `onOpenChange` | `(open: boolean) => void` |         | Called when the trigger opens it, or a close button, Escape, the backdrop, a swipe, or a `<form method="dialog">` closes it |

## Dialog.Trigger

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

`props` holds `aria-haspopup`, `aria-expanded`, `aria-controls`, `data-state`, and an attachment that adds the click listener. Spread it onto a `<button>`, or a component that renders one, so Enter and Space work. A click handler on it that calls `event.preventDefault()` keeps the dialog closed, so a loading or disabled `Button` does not open it.

## Dialog.Content

| Prop                      | Type                                                         | Default   | Notes                                                                                                                   |
| ------------------------- | ------------------------------------------------------------ | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `side`                    | `'top' \| 'right' \| 'bottom' \| 'left' \| 'start' \| 'end'` |           | Makes the dialog a sheet along that edge                                                                                |
| `swipe`                   | `boolean`                                                    | `true`    | Whether a swipe toward its edge closes a sheet. No effect without `side`                                                |
| `handle`                  | `boolean`                                                    | `false`   | Shows a grab bar on the inner edge of a `top` or `bottom` sheet                                                         |
| `interactOutsideBehavior` | `'close' \| 'ignore'`                                        | `'close'` | What a press on the backdrop does                                                                                       |
| `escapeKeydownBehavior`   | `'close' \| 'ignore'`                                        | `'close'` | What Escape does                                                                                                        |
| `duration`                | `number`                                                     |           | Milliseconds of the open and close animations                                                                           |
| `easing`                  | `string`                                                     |           | CSS easing function of the open and close animations                                                                    |
| `onCloseAutoFocus`        | `(event: Event) => void`                                     |           | Called once the dialog has closed, before it returns focus. `event.preventDefault()` keeps the dialog from moving focus |
| `ref`                     | `HTMLDialogElement`                                          |           | Bindable                                                                                                                |

Renders a `<dialog>` while the dialog is open or closing, and nothing while it is closed, so state inside it, such as a typed value, resets on each open. Attributes it does not name go to the `<dialog>`, except `id`, `open`, `role`, `aria-labelledby`, and `aria-describedby`, which it sets.

Without `duration` and `easing` a dialog opens over `--palta-duration-dialog` with `--palta-ease-enter`, a sheet over `--palta-duration-panel`, and both close over `--palta-duration-quick` with `--palta-ease-standard`. Set, each applies to opening and closing, and to the backdrop. A sheet released after a drag goes back or closes on a spring easing instead.

## Dialog.Title

Renders an `<h2>` that names the dialog. Every dialog needs one: without a title or an `aria-label` on `Dialog.Content`, the dialog has no accessible name, and in development the content logs a warning.

## Dialog.Description

Renders a `<p>` that describes the dialog. Optional.

## Dialog.Close

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The button element, with or without `child`                        |

Renders a `<button type="button">` that closes the dialog. A click handler on it that calls `event.preventDefault()` keeps the dialog open. Put it inside `Dialog.Content`.

## Behavior

- The content is a native `<dialog>` opened with `showModal()`. It sits in the browser's top layer, above every other element whatever their `z-index`, and the rest of the page is inert: it takes no clicks, focus, or page search until the dialog closes.
- The `<dialog>` renders where `Dialog.Content` is placed, so it takes the theme, font, and `dir` of its ancestors, such as a `data-theme` set on a section.
- On open, focus moves to the first focusable element inside, in DOM order, or to an element inside with an `autofocus` attribute when there is one. With nothing focusable inside, the dialog itself takes focus. On close it returns to the element that had it before, or to the trigger.
- `onCloseAutoFocus` runs once per close, after the dialog has left the top layer and the page takes input again, before the dialog returns focus. When it runs, the browser has already tried to return focus to the element focused before opening. After `event.preventDefault()` the dialog moves no focus. The event is never dispatched, so its `target` is `null`. Opening the dialog again during its closing animation cancels the close, and `onCloseAutoFocus` is not called. Removing an open or closing `Dialog.Content` does not call it.
- Tab from the last focusable element inside moves focus to the first, and Shift+Tab from the first to the last, so focus stays in the dialog while it is open.
- Escape, a press on the backdrop, `Dialog.Close`, and setting `open` to `false` close the dialog. With nested dialogs, Escape and the backdrop close only the topmost one.
- With `escapeKeydownBehavior="ignore"`, Escape leaves the dialog open, but browsers limit how often a page can do that: after a few presses of Escape with no other input between, the browser closes the dialog, and `onOpenChange` reports it.
- A dialog whose content is inside another dialog's content has a lighter backdrop, at 40% of `--palta-color-backdrop`, so the outer dialog shows dimmed behind the inner one.
- A press that starts inside the dialog and ends on the backdrop, such as a text selection, does not close it.
- A `<form method="dialog">` inside closes the dialog when submitted, without the closing animation.
- The page does not scroll while a dialog is open. A page scrollbar that takes up space is hidden, and the root gets padding of the same width on that side, so the page content does not move and the backdrop and a sheet reach the edge of the viewport. Elements of the page with `position: fixed` are not padded: one that spans to that edge grows into the scrollbar's space until the dialog closes. A root with `scrollbar-gutter: stable` keeps its gutter and gets no padding.
- Opening fades the dialog in with a small lift and scale, and a sheet slides in from its edge; the backdrop fades in. Closing plays the reverse, and the dialog stays modal until the animations end, taking no clicks or keys meanwhile. Closing while it opens, or opening while it closes, turns the animations around from where they are. Under reduced motion both are instant, also with `duration` set. A browser without `@starting-style` shows the dialog at rest at once, and still animates the close.
- A sheet follows a drag toward its edge with a touch, pen, or mouse, and the backdrop fades as it goes. Dragged the other way, it gives a few pixels at most. Released past a quarter of its size, or flicked toward the edge, it closes; otherwise it springs back. Both continue from where the sheet is, at the pointer's speed. A close by swipe returns focus and calls `onOpenChange` like any other close. The click that follows the release of a drag does not reach the element under the pointer.
- A drag starts anywhere on the sheet except:
  - on a control: a button, link, field, editable text, or element with a role such as `tab` or `option`;
  - inside a popover element in the sheet, or inside the toasts of a `Toaster`;
  - on text with a mouse, which selects it;
  - inside a list that can still scroll that way: there the pointer scrolls the list, and once the list is at its top, a drag down moves the sheet.
- A press that first moves across the axis does not drag. A second pointer or a cancelled pointer ends the drag, and the sheet goes back.
- `start` and `end` sheets swipe toward their edge in the text direction. `interactOutsideBehavior` and `escapeKeydownBehavior` do not change swiping; `swipe={false}` turns it off. Under reduced motion the sheet still follows the pointer, and a release closes it or puts it back at once.
- Tooltips inside the dialog render inside it, so they show above the backdrop. While the dialog is the topmost open one, the toasts of a `Toaster` render at its end, above it.

## Accessibility

The content has the `dialog` role from the `<dialog>` element, with `aria-labelledby` pointing at `Dialog.Title` and `aria-describedby` at `Dialog.Description` when they are present. The grab bar is `aria-hidden`: a swipe is a shortcut, and a sheet still needs a close button for keyboards and screen readers. The trigger has `aria-haspopup="dialog"` and `aria-expanded`, and `aria-controls` points at the content while it is in the DOM.

Keep the title short and specific, such as "Rename snapshot". An icon-only close button needs an `aria-label`.

## Styling hooks

- Content: `data-slot="dialog-content"`, `data-state` (`open` or `closed`), `data-side` on a sheet, and `data-dragging` while a drag moves a sheet. The backdrop is its `::backdrop`. While a drag moves a sheet, its `translate` is set inline.
- Title, description, close button, and the default trigger: `data-slot="dialog-title"`, `"dialog-description"`, `"dialog-close"`, and `"dialog-trigger"`. The trigger also has `data-state`.
- The content is a flex column with `--palta-space-4` between its children and `--palta-space-5` of padding, on `--palta-color-surface-overlay` with `--palta-shadow-modal` and `--palta-radius-lg`. It is `--palta-measure-dialog` (540px) wide, narrower on small screens, and at most the viewport height less `--palta-space-8` on each side. A description right after the title sits closer to it. In forced colors it has a 1px `CanvasText` border.
- A sheet spans the full height of the viewport on the left, right, start, and end edges, at `--palta-measure-sheet` (360px) wide, with square corners. On the top and bottom edges it spans the full width, with `--palta-radius-lg` on its two inner corners.
- The grab bar, `data-slot="dialog-handle"`, is `--palta-space-8` wide and `--palta-space-1` tall, centered `--palta-space-2` from the inner edge, inside the content's padding. It is `--palta-color-content-tertiary` at 45%, with `--palta-color-edge-solid` along its top.
- The backdrop is `--palta-color-backdrop`, and 40% of it on a nested dialog.
- The default trigger and close button have no look of their own: no margin, padding, border, or fill, and the font and color of their parent. Disabled, their text is `--palta-color-content-disabled`.
