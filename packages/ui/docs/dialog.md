# Dialog

`Dialog` opens a window over the page for a task that needs the user's attention before they go back to the page, such as a settings form; with `side` it is a sheet that slides in from an edge of the viewport, such as navigation on a phone. Its parts are `Dialog.Root`, `Dialog.Trigger`, `Dialog.Content`, `Dialog.Header`, `Dialog.Body`, `Dialog.Footer`, `Dialog.Title`, `Dialog.Description`, and `Dialog.Close`.

```js
import { Button, Dialog, Tabs, Textarea } from '@paltaio/ui';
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

In place of `closeButton`, a close button of your own, such as one with a tooltip, goes last in the content, so focus starts on the first field, and CSS places it in the corner. The content is its containing block. Padding at the end of the title keeps a long title clear of the button:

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
		z-index: 1;
		inset-block-start: var(--palta-space-4);
		inset-inline-end: var(--palta-space-4);
	}
</style>
```

Content taller than the viewport scrolls the whole dialog. To keep the title and the buttons in view, put them in `Dialog.Header` and `Dialog.Footer`, and the rest in `Dialog.Body`, which scrolls on its own. Once a dialog has one part, all its content goes in parts: the content then has no padding or gap of its own, and only elements out of the flow, such as a corner button, sit beside the parts. An element of your own placed over the header needs `z-index: 1`, as the corner button above has. A Save button in the footer submits a form in the body through its `form` attribute:

```svelte
<Dialog.Content closeButton>
	<Dialog.Header>
		<Dialog.Title>Edit group</Dialog.Title>
		<Dialog.Description>Changes apply to the 6 hosts in web.</Dialog.Description>
	</Dialog.Header>
	<Dialog.Body label="Group settings">
		<form id="group-form" onsubmit={save}>
			<label>Name <input name="name" /></label>
			...
		</form>
	</Dialog.Body>
	<Dialog.Footer>
		<Dialog.Close>
			{#snippet child({ props })}
				<Button {...props}>Cancel</Button>
			{/snippet}
		</Dialog.Close>
		<Button type="submit" form="group-form" variant="primary">Save</Button>
	</Dialog.Footer>
</Dialog.Content>
```

A tab list goes in the header, with `Tabs.Root` around the header and the panels, and a `Dialog.Body` in each panel; with `keepMounted` each panel keeps its own scroll position. With `height="fixed"` the dialog keeps one height on every tab, so the tab list and the footer do not move. Elements between the content and the parts, here a `<form>`, `Tabs.Root` and `Tabs.Content`, pass the height down to the body. Below `sheetBelow`, here the `compact` breakpoint, the dialog is a bottom sheet with a grab bar:

```svelte
<Dialog.Content size="lg" height="fixed" closeButton sheetBelow="compact">
	<form onsubmit={importHosts}>
		<Tabs.Root bind:value={tab}>
			<Dialog.Header>
				<Dialog.Title>Import hosts</Dialog.Title>
				<Tabs.List size="sm" aria-label="Ways to import">...</Tabs.List>
			</Dialog.Header>
			<Tabs.Content value="file" keepMounted>
				<Dialog.Body>...</Dialog.Body>
			</Tabs.Content>
			<Tabs.Content value="network" keepMounted>
				<Dialog.Body label="Hosts found">...</Dialog.Body>
			</Tabs.Content>
		</Tabs.Root>
		<Dialog.Footer>...</Dialog.Footer>
	</form>
</Dialog.Content>
```

A sheet takes the same parts:

```svelte
<Dialog.Content side="bottom" handle height="fixed" closeButton>
	<Dialog.Header>
		<Dialog.Title>Deploy details</Dialog.Title>
	</Dialog.Header>
	<Dialog.Body label="Deploy 4.18.2">...</Dialog.Body>
	<Dialog.Footer>...</Dialog.Footer>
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
<Dialog.Content side="bottom" handle height="fixed">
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

| Prop                      | Type                                                         | Default   | Notes                                                                                                                     |
| ------------------------- | ------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------- |
| `side`                    | `'top' \| 'right' \| 'bottom' \| 'left' \| 'start' \| 'end'` |           | Makes the dialog a sheet along that edge                                                                                  |
| `swipe`                   | `boolean`                                                    | `true`    | Whether a swipe toward its edge closes a sheet. No effect without `side`                                                  |
| `handle`                  | `boolean`                                                    | `false`   | Shows a grab bar on the inner edge of a `top` or `bottom` sheet                                                           |
| `size`                    | `'md' \| 'lg'`                                               | `'md'`    | Width: `--palta-measure-dialog` or `--palta-measure-dialog-wide`, narrower on small screens. No effect on a sheet         |
| `height`                  | `'fit' \| 'fixed'`                                           | `'fit'`   | `fixed`: `--palta-measure-dialog-block` tall whatever the content, at most the viewport. No effect on a side sheet        |
| `sheetBelow`              | `string`                                                     |           | `'compact'`, `'sidebar'`, `'panel'`, or a CSS length. Below this viewport width a dialog without `side` is a bottom sheet |
| `closeButton`             | `boolean`                                                    | `false`   | Renders a close button in the top inline-end corner, after the children                                                   |
| `interactOutsideBehavior` | `'close' \| 'ignore'`                                        | `'close'` | What a press on the backdrop does                                                                                         |
| `escapeKeydownBehavior`   | `'close' \| 'ignore'`                                        | `'close'` | What Escape does                                                                                                          |
| `duration`                | `number`                                                     |           | Milliseconds of the open and close animations                                                                             |
| `easing`                  | `string`                                                     |           | CSS easing function of the open and close animations                                                                      |
| `onCloseAutoFocus`        | `(event: Event) => void`                                     |           | Called once the dialog has closed, before it returns focus. `event.preventDefault()` keeps the dialog from moving focus   |
| `ref`                     | `HTMLDialogElement`                                          |           | Bindable                                                                                                                  |

Renders a `<dialog>` while the dialog is open or closing, and nothing while it is closed, so state inside it, such as a typed value, resets on each open. Attributes it does not name go to the `<dialog>`, except `id`, `open`, `role`, `aria-labelledby`, and `aria-describedby`, which it sets.

With `height="fixed"` a centered dialog is the smaller of `--palta-measure-dialog-block` (640px) and the viewport less `--palta-space-8` on each side; a top or bottom sheet the smaller of the same token and the viewport less `--palta-space-12`. A short body leaves space below its content, above the footer.

Paragraphs, headings, and list items in the content, the title and the description among them, wrap so that the last line does not hold one word alone where the browser has `text-wrap-style: pretty` or `balance`; put text set straight into the body in a `<p>`.

Below `sheetBelow` the dialog is a bottom sheet with a grab bar, as with `side="bottom" handle`: it slides in from the bottom and a swipe down closes it, unless `swipe` is `false`. At or above that width it is the dialog as set. Crossing the width while it is open switches it at once, with no animation, and keeps focus and the scroll position of its body.

The close button of `closeButton` is a ghost `Button` of size `sm` with the close icon, named by the `close` message. It renders after the children, so focus starts on the first field and the button is the last tab stop, and it closes the dialog as `Dialog.Close` does.

Without `duration` and `easing` a dialog opens over `--palta-duration-dialog` with `--palta-ease-enter`, a sheet over `--palta-duration-panel`, and both close over `--palta-duration-quick` with `--palta-ease-standard`. Set, each applies to opening and closing, and to the backdrop. A sheet released after a drag goes back or closes on a spring easing instead.

## Dialog.Header

Renders a `<div>` that holds the title, the description, and controls below them such as a `Tabs.List`. It stays in view while the body scrolls. Attributes go to the `<div>`; `ref` is bindable.

## Dialog.Body

| Prop          | Type             | Default | Notes                                                                                                                                                                             |
| ------------- | ---------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`       | `string`         |         | Names the scroller, which then is a `region` landmark                                                                                                                             |
| `focusable`   | `boolean`        |         | `true` puts the scroller in the tab order while its content overflows, `false` keeps it out. Unset, it is a tab stop while its content overflows and holds no tab stop of its own |
| `ref`         | `HTMLDivElement` |         | Bindable. The root element                                                                                                                                                        |
| `viewportRef` | `HTMLDivElement` |         | Bindable. The element that scrolls                                                                                                                                                |

Renders a vertical `ScrollArea` that takes the height the header and the footer leave and scrolls its content. It also takes `type`, `scrollHideDelay`, and `viewportClass` from `ScrollArea`; other attributes go to its root. Its padding is inside the scroller, so the content scrolls under its edges.

## Dialog.Footer

| Prop    | Type             | Default | Notes                                                                               |
| ------- | ---------------- | ------- | ----------------------------------------------------------------------------------- |
| `start` | `Snippet`        |         | Rendered first, at the inline start of the row, with the actions grouped at the end |
| `ref`   | `HTMLDivElement` |         | Bindable                                                                            |

Renders a `<div>` that holds the dialog's actions in a row at the inline end, with `--palta-space-2` between them. It stays in view while the body scrolls. Other attributes go to the `<div>`.

Put the dismiss action, such as `Cancel` in a `Dialog.Close`, first and the primary action last. A destructive action takes the primary's place, as a `Button` with `variant="danger"`. An action that is neither, or a note on the actions such as a count of unsaved changes, goes in `start`, whose items sit at the inline start of the row, `--palta-space-2` apart. With `start`, the actions are laid out as a group of their own at the inline end, so they stay together: a `start` too wide to share the row with the whole group takes its own row above it:

```svelte
<Dialog.Footer>
	{#snippet start()}
		<Button onclick={addSchedule}>Add schedule</Button>
	{/snippet}
	<Dialog.Close>
		{#snippet child({ props })}
			<Button {...props}>Done</Button>
		{/snippet}
	</Dialog.Close>
</Dialog.Footer>
```

Items that do not fit on one row wrap whole onto the next, in the same order, the actions at the inline end inside their group and a `start` at the inline start, with `--palta-space-2` between rows; a button keeps its width and its label stays on one line.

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
- On open, focus stays on the dialog itself when `Dialog.Content` has `autofocus`. Otherwise it moves to the first element inside with an `autofocus` attribute that takes focus, so one in a hidden panel or a disabled field is passed over, else to the first element in the tab order, in DOM order, skipping the viewport of a `ScrollArea` that holds tab stops, else to the dialog itself. A scroller out of the tab order, such as the viewport of a `ScrollArea` that does not overflow, never takes it, in any browser. On close focus returns to the element that had it before, or to the trigger.
- With a header, body, or footer, the header and the footer never shrink, and the body takes the height left, down to nothing, and scrolls its content. With `height="fit"` the dialog is as tall as its content up to its limit, and past it the body scrolls; as the content changes, a bottom sheet's top edge moves. With `height="fixed"`, changing tabs, or anything else in the body, does not move the header or the footer. Once the header and the footer do not fit together, the whole dialog scrolls them, or, when an element such as a form holds them, that element does.
- A centered dialog with `height="fit"`, one that opens with no `side` and not below `sheetBelow`, opens centered and then keeps its bottom edge where it opened: content that grows, such as an error shown after a failed save, moves its top edge up, and content that shrinks moves it down, so the footer and the button just pressed in it stay under the pointer. Put the error of an action in the body or in the footer's `start`.
- The top edge of such a dialog stops `--palta-space-8` from the top of the viewport; past that the body scrolls with the header and the footer in place, or, without parts, the whole dialog scrolls. On a viewport resize the bottom edge goes where a centered dialog of the opening height sits, at least `--palta-space-8` from the bottom. Each open centers the dialog for the height it has then; opening again while it closes keeps the height it opened at. A dialog that turns into a sheet while open follows the sheet's rules, and takes its opening height again when it turns back; one that opens as a sheet and turns centered is centered on every change. Content that changes at the top, such as a tab list over panels of different heights or a search over its results, moves with the top edge: give that dialog `height="fixed"`, which keeps one height and stays centered.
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
- A drag starts anywhere on the sheet, including on buttons and links, and on the backdrop when `interactOutsideBehavior` is `close`, except:
  - on fields, editable text, switches, sliders, resizable handles, sortable handles, or draggable elements;
  - on the scrollbar of a scroll area, such as that of a `Dialog.Body`;
  - inside a popover element, a nested dialog, or the toasts of a `Toaster`;
  - with a mouse, on text outside a button, link, tab, option, menu item, or tree item, which selects it;
  - inside a list that can still scroll that way: there the pointer scrolls the list, and once the list is at its top, a drag down moves the sheet. A `Dialog.Body` is such a list; a drag on the header or the footer moves the sheet.
- A press that first moves across the axis does not drag. A second pointer or a cancelled pointer ends the drag, and the sheet goes back.
- `start` and `end` sheets swipe toward their edge in the text direction. Apart from dragging on the backdrop, `interactOutsideBehavior` and `escapeKeydownBehavior` do not change swiping; `swipe={false}` turns it off. Under reduced motion the sheet still follows the pointer, and a release closes it or puts it back at once.
- A sheet that reaches the bottom of the viewport, on the `bottom`, `left`, `right`, `start`, or `end` edge or below `sheetBelow`, adds the device's bottom inset, `env(safe-area-inset-bottom)`, to the space under its last part, such as the footer's bottom padding, or to its own bottom padding without parts. Its fill runs on under the inset. Browsers report an inset only on a page whose viewport meta tag has `viewport-fit=cover`. A centered dialog and a top sheet take none.
- Tooltips inside the dialog render inside it, so they show above the backdrop. While the dialog is the topmost open one, the toasts of a `Toaster` render at its end, above it.

## Accessibility

The content has the `dialog` role from the `<dialog>` element, with `aria-labelledby` pointing at `Dialog.Title` and `aria-describedby` at `Dialog.Description` when they are present. The grab bar is `aria-hidden`: a swipe is a shortcut, and a sheet still needs a close button for keyboards and screen readers. The trigger has `aria-haspopup="dialog"` and `aria-expanded`, and `aria-controls` points at the content while it is in the DOM.

Keep the title short and specific, such as "Rename snapshot". An icon-only close button needs an `aria-label`.

The scroller of `Dialog.Body` is in the tab order while its content overflows and holds no tab stop of its own, so a keyboard can scroll it, and with `label` it is a named `region`. A body of fields or links stays out of the tab order: they scroll it into view as they take focus.

## Styling hooks

- Content: `data-slot="dialog-content"` and
  - `data-state`: `open` or `closed`;
  - `data-side` on a sheet, also below `sheetBelow`;
  - `data-size`: `md` or `lg`;
  - `data-height`: `fit` or `fixed`;
  - `data-anchored` while a centered dialog keeps its bottom edge where it opened, with the height it opened at, in pixels, inline in `--palta-dialog-open-height`;
  - `data-parts`: the kinds of part inside it, in the order `header body footer`, such as `"header footer"`;
  - `data-close-button` with `closeButton`;
  - `data-dragging` while a drag moves a sheet.

  The backdrop is its `::backdrop`. While a drag moves a sheet, its `translate` is set inline.

- Title, description, `Dialog.Close`, and the default trigger: `data-slot="dialog-title"`, `"dialog-description"`, `"dialog-close"`, and `"dialog-trigger"`. The trigger also has `data-state`.
- Header, body, footer, the footer's `start`, and its group of actions: `data-slot="dialog-header"`, `"dialog-body"` on the body's root, `"dialog-footer"`, `"dialog-footer-start"`, and `"dialog-footer-actions"`. The actions are always in that group, and it lays them out only with `start`; without it the group has `display: contents` and the actions lay out as the footer's own items.
- With a body, a 1px `--palta-color-border-default` line runs along the bottom of the header and the top of the footer, the full width of the dialog, at every scroll position. A footer after a header alone has its line too, and the header none. In forced colors the lines are `CanvasText`. A header alone or a footer alone has no line.
- The header has `--palta-space-5` on the inline sides and the top, `--palta-space-4` between its children, and, with a body or a footer, `--palta-space-4` at its bottom, above the line. With a body, a header whose last child is a `Tabs.List` has no bottom padding, so the tab list and the line of the selected tab sit on the header's line.
- The body has `--palta-space-5` on the inline sides and `--palta-space-4` above and below, inside its scroller.
- The body's scroller has `scroll-padding-block: var(--palta-space-4)`, so a control that focus scrolls into view stops clear of the lines.
- The footer has `--palta-space-5` on the inline sides and the bottom and, with a header or a body, `--palta-space-4` below its line. Its items are centered on the row.
- Where a part is missing, the space at that edge is a plain dialog's, so a header alone or a footer alone sits as it would without parts.
- `--palta-dialog-safe-bottom` on the content holds the bottom inset a sheet adds under its last content: `env(safe-area-inset-bottom, 0px)` on a sheet that reaches the bottom of the viewport, `0px` on other dialogs. Content that sets its own end padding, such as a list that scrolls down to the sheet's edge, can add it.
- While an element inside the dialog that holds a `Dialog.Body` as its direct child, such as a tab panel, has keyboard focus, the body's scroller draws the focus ring in its place.
- The button of `closeButton`, `data-slot="dialog-close-button"`, sits `--palta-space-4` from the top and the inline end. A title in the header, or right inside the content, ends before it; the description starts below the button and takes the full width.
- An element between the content and the parts, such as a `<form>` or `Tabs.Root`, up to three levels deep, is a flex column. One that holds a body takes the height left and can shrink, and once its body has shrunk to nothing it scrolls the header and footer it holds; one without a body keeps its size. These rules have no specificity, so your own styles on the element win. A nested dialog, and the parts inside it, do not count.
- The content is a flex column with `--palta-space-4` between its children and `--palta-space-5` of padding, on `--palta-color-surface-overlay` with `--palta-shadow-modal` and `--palta-radius-lg`. It is `--palta-measure-dialog` (540px) wide, narrower on small screens, and at most the viewport height less `--palta-space-8` on each side. A description right after the title sits closer to it. In forced colors it has a 1px `CanvasText` border.
- With `size="lg"` the content is `--palta-measure-dialog-wide` (720px) wide, narrower on small screens.
- A sheet spans the full height of the viewport on the left, right, start, and end edges, at `--palta-measure-sheet` (360px) wide, with square corners. On the top and bottom edges it spans the full width, with `--palta-radius-lg` on its two inner corners.
- The grab bar, `data-slot="dialog-handle"`, is `--palta-space-8` wide and `--palta-space-1` tall, centered `--palta-space-2` from the inner edge, above the body. It is `--palta-color-content-tertiary` at 45%, with `--palta-color-edge-solid` along its top.
- The backdrop is `--palta-color-backdrop`, and 40% of it on a nested dialog.
- `Dialog.Trigger` and `Dialog.Close` without `child` have no look of their own: no margin, padding, border, or fill, and the font and color of their parent. Disabled, their text is `--palta-color-content-disabled`.
