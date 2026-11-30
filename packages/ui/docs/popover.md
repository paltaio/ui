# Popover

`Popover` opens a panel next to a button for content that is not a menu or a list of options, such as filters over a list, the details of a row, or a small form. It is a non-modal dialog: the rest of the page stays usable, and focus leaving the panel closes it. Its parts are `Popover.Root`, `Popover.Trigger`, `Popover.Content`, `Popover.Title`, `Popover.Description`, `Popover.Footer`, and `Popover.Close`.

```js
import { Button, Field, Input, Popover, Select } from '@paltaio/ui';
import { iconFilter, iconRename, iconStatusInfo } from '@paltaio/ui/icons';
```

## Examples

A filter panel. `Popover.Trigger` renders a `<button>`. To open the popover from a `Button`, render it from the `child` snippet and spread `props` onto it. The panel is as wide as its content, so a form inside it gets a width:

```svelte
<script>
	let open = $state(false);
	let region = $state('any');

	function apply(event) {
		event.preventDefault();
		// Apply the filters, then close the panel.
		open = false;
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button {...props} size="sm" icon={iconFilter}>Filters</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content style="inline-size: 18rem">
		<Popover.Title>Filter hosts</Popover.Title>
		<form id="filters" onsubmit={apply}>
			<Field label="Running">
				{#snippet child({ props })}
					<input {...props} type="checkbox" class="palta-checkbox" name="status" value="running" />
				{/snippet}
			</Field>
			<Field label="Region">
				{#snippet child({ props })}
					<Select.Root bind:value={region} name="region">
						<Select.Trigger {...props} />
						<Select.Content>
							<Select.Item value="any">Any region</Select.Item>
							<Select.Item value="eu-west">eu-west</Select.Item>
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
		</form>
		<Popover.Footer>
			<Button type="reset" form="filters">Reset</Button>
			<Button type="submit" form="filters" variant="primary">Apply</Button>
		</Popover.Footer>
	</Popover.Content>
</Popover.Root>
```

A detail card from an icon button in a row. With nothing focusable inside, the panel itself takes focus:

```svelte
<Popover.Root>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				size="sm"
				variant="ghost"
				icon={iconStatusInfo}
				aria-label="Details of run 4812"
			/>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content align="end">
		<Popover.Title>Run 4812</Popover.Title>
		<Popover.Description>Nightly backup, started today at 02:00:14.</Popover.Description>
		<dl>
			<dt>Duration</dt>
			<dd>6 m 12 s</dd>
			<dt>Cost</dt>
			<dd>$0.42</dd>
		</dl>
	</Popover.Content>
</Popover.Root>
```

An inline rename form. Without a `Popover.Title`, name the panel with `aria-label`. `autofocus` puts focus on the field when the panel opens. `Popover.Close` takes a `child` snippet the same way as the trigger. The actions go in `Popover.Footer`, and Save reaches the form through its `form` attribute:

```svelte
<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button {...props} size="sm" variant="ghost" icon={iconRename} aria-label="Rename web-01" />
		{/snippet}
	</Popover.Trigger>
	<Popover.Content aria-label="Rename web-01" style="inline-size: 16rem">
		<form id="rename" onsubmit={save}>
			<Field label="Name">
				{#snippet child({ props })}
					<Input {...props} name="name" bind:value={name} autocomplete="off" autofocus />
				{/snippet}
			</Field>
		</form>
		<Popover.Footer>
			<Popover.Close>
				{#snippet child({ props })}
					<Button {...props}>Cancel</Button>
				{/snippet}
			</Popover.Close>
			<Button type="submit" form="rename" variant="primary">Save</Button>
		</Popover.Footer>
	</Popover.Content>
</Popover.Root>
```

## Popover.Root

Renders no element.

| Prop           | Type                      | Default | Notes                                                                                            |
| -------------- | ------------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| `open`         | `boolean`                 | `false` | Bindable                                                                                         |
| `onOpenChange` | `(open: boolean) => void` |         | Called when the trigger, `Popover.Close`, Escape, or a press or focus outside opens or closes it |

`onOpenChange` is not called when `open` changes from your code.

## Popover.Trigger

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

Renders a `<button type="button">` that opens and closes the popover. Other attributes go to the button.

`props` holds `aria-haspopup`, `aria-expanded`, `aria-controls`, `data-state`, and an attachment that adds the click listener. Spread it onto a `<button>`, or a component that renders one, so Enter and Space work. A click handler on it that calls `event.preventDefault()` keeps the popover as it is, so a loading or disabled `Button` does not open it.

## Popover.Content

| Prop         | Type                                     | Default    | Notes                                                   |
| ------------ | ---------------------------------------- | ---------- | ------------------------------------------------------- |
| `side`       | `'top' \| 'right' \| 'bottom' \| 'left'` | `'bottom'` | Flips to the opposite side when there is no room        |
| `align`      | `'start' \| 'center' \| 'end'`           | `'start'`  | Alignment along the side                                |
| `sideOffset` | `number`                                 | `4`        | Distance from the trigger in pixels                     |
| `duration`   | `number`                                 |            | Milliseconds of the open and close animations           |
| `easing`     | `string`                                 |            | CSS easing function of the open and close animations    |
| `to`         | `HTMLElement \| string`                  |            | Element, or selector, the content renders at the end of |
| `role`       | `'dialog' \| 'listbox'`                  | `'dialog'` | A listbox does not move focus when it opens             |
| `ref`        | `HTMLDivElement`                         |            | Bindable                                                |

Renders a `<div role="dialog">`, or `role="listbox"` with that `role`, while the popover is open or closing, and nothing while it is closed, so state inside it, such as a typed value, resets on each open. Without `to`, the content renders at the end of the open `Dialog.Content` it is in, so it shows above the dialog's backdrop, or else at the end of `document.body`. Content rendered into `document.body` takes the theme, font, and direction of the page; set `to` to an element inside a `data-theme` or `dir` subtree to keep that subtree's. `start` and `end` follow the direction set on `Config`. Attributes it does not name, such as `aria-label`, `class`, and `style`, go to the `<div>`.

The content stays 8px inside the viewport and shifts along its side. Above or below the trigger (`top`, `bottom`), it flips to the opposite side when its own side has no room for all of it; with room for all of it on neither side, it takes the roomier side and covers as much of the trigger as it needs, and scrolls inside only when it is taller than the viewport less 16px. Content there that grows while open, such as a form that shows more fields, is placed again the same way, and when it changes side or how far it covers the trigger it glides there over `--palta-duration-panel`. Beside the trigger (`left`, `right`), it flips when its side has no room, takes the roomier side when neither has, and narrows to the room it has; content there that grows while open stays on its side. It is as wide as its content, at most 336px, and never wider than the room it has; a `max-inline-size` set through `class` or `style` replaces both limits, and an `inline-size` sets a width up to them. Above or below the trigger the content is placed by its full height, so give it no height limit of its own: put one on an element inside it, with `flex: none` so the content's column does not shrink it.

The content is a flex column with `--palta-space-3` between its children. Fields, forms, and other blocks fill its width; a `Button` placed straight in it keeps the width of its label. Its paragraphs, headings, and list items, the title and the description among them, wrap so that the last line does not hold one word alone where the browser has `text-wrap: pretty` or `balance`; put text set straight into the content in a `<p>`.

Without `duration` and `easing` the popover opens over `--palta-duration-menu` with `--palta-ease-enter` and closes over `--palta-duration-fast` with `--palta-ease-standard`. Set, each applies to opening and closing. Opening fades the content in and grows it a little out of the trigger's side; closing reverses it, faster, and the closing content takes no presses. Under reduced motion both are instant, also with `duration` set. Closing content runs the empty `palta-list-exit` animation for as long as it closes, and leaves the DOM when it ends. An `animation` set on the content replaces it, and closed content then stays in the DOM: on `[data-state='closed']`, add `palta-list-exit` to your list with the closing duration, as in `animation: my-exit 150ms, palta-list-exit 150ms`.

## Popover.Title and Popover.Description

`Popover.Title` renders an `<h2>` that names the content. `Popover.Description` renders a `<p>` that describes it, in the secondary color at the small text size. Both are optional; without a title, pass an `aria-label` to `Popover.Content`.

## Popover.Footer

| Prop  | Type             | Default | Notes    |
| ----- | ---------------- | ------- | -------- |
| `ref` | `HTMLDivElement` |         | Bindable |

Renders a `<div>`; put it last in `Popover.Content`: the content's actions in a row at the inline end, `--palta-space-2` apart, that wraps onto more rows when they do not fit. A 1px `--palta-color-border-default` line above it runs the full width of the content, with the content's gap above the line and `--palta-space-3` under it. Other attributes go to the `<div>`. Put the dismiss action first and the primary action last; a submit or reset button in the footer reaches a form above it through its `form` attribute, as in the filter panel and the rename form above. The footer is part of what the content scrolls, so in a panel too short for everything it holds, the footer scrolls out of view with the rest; it does not stay in view as `Dialog.Footer` does. A form tall enough to scroll belongs in a `Dialog`.

## Popover.Close

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The button element, with or without `child`                        |

Renders a `<button type="button">` that closes the popover and returns focus to the trigger. Other attributes go to the button. A click handler on it that calls `event.preventDefault()` keeps the popover open.

## Keyboard and focus

| Key or action                    | Result                                                                                        |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| Enter, Space on the trigger      | Opens or closes the popover                                                                   |
| Opening                          | Focus moves to the element with `autofocus`, else the first one Tab reaches, else the content |
| Escape                           | Closes the popover and returns focus to the trigger                                           |
| `Popover.Close`, the trigger     | Closes the popover and returns focus to the trigger                                           |
| Tab past the last element        | Closes the popover and moves focus on from the trigger                                        |
| Shift+Tab past the first element | Moves focus to the trigger and leaves the popover open                                        |
| Focus moved outside from script  | Closes the popover; focus stays where it went                                                 |
| A press outside                  | Closes the popover; focus goes where the press puts it                                        |

The element that takes focus on opening shows no focus ring when the last input on the trigger or the content was a pointer press, and shows one when it was a key. A text field, such as an `Input` with `autofocus`, shows the ring the browser gives it on a click.

Setting `open` to `false` from your code also returns focus to the trigger when it was inside the content.

## Nesting

A `Select`, `DropdownMenu`, `Tooltip`, or another `Popover` opened from inside the content counts as part of it: pressing or focusing inside them leaves the popover open, and Escape closes the innermost one first. Inside a `Dialog`, Escape and a press on the backdrop close only the popover.

## Accessibility

The content has `role="dialog"`, or `role="listbox"` for a list the trigger drives with `aria-activedescendant`, which does not move focus when it opens; when the role changes from `listbox` to `dialog` while open, focus moves into the content as it does on open. It has `aria-labelledby` pointing at `Popover.Title` and `aria-describedby` at `Popover.Description` when they are present. The trigger has `aria-haspopup="dialog"` and `aria-expanded`, and `aria-controls` points at the content while it is in the DOM; the trigger of a listbox content sets `aria-haspopup="listbox"` itself, on the element it renders through `child`. An icon-only trigger needs an `aria-label`.

## Styling hooks

- Content: `data-slot="popover-content"`, `data-state` (`open` or `closed`), and `data-side` and `data-align` with the placement after flipping. It is on `--palta-color-surface-overlay` with `--palta-shadow-popover` and `--palta-radius-lg`, has `--palta-space-4` of padding, and stacks at `--palta-layer-popover`. In forced colors it has a 1px `CanvasText` edge inside its box, and the footer's line is `CanvasText`.
- Title, description, footer, close button, and the default trigger: `data-slot="popover-title"`, `"popover-description"`, `"popover-footer"`, `"popover-close"`, and `"popover-trigger"`. The trigger also has `data-state`. A description right after the title sits closer to it.
- The default trigger and close button have no look of their own: no margin, padding, border, or fill, and the font and color of their parent. Disabled, their text is `--palta-color-content-disabled`.
