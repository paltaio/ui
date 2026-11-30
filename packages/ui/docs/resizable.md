# Resizable

`Resizable` splits a region into panels with a divider between them that the user drags, such as a details panel beside the page, or an editor above a terminal. Its parts are `Resizable.Group`, `Resizable.Panel`, and `Resizable.Handle`.

```js
import { Resizable } from '@paltaio/ui';
```

## Examples

A panel with a `defaultSize` keeps a size of its own, and the handle beside it changes that size. A panel without one fills the space left. A details panel beside the page, in pixels, that the user can collapse:

```svelte
<Resizable.Group>
	<Resizable.Panel minSize={240} unit="px">
		<main>...</main>
	</Resizable.Panel>
	<Resizable.Handle aria-label="Resize details" />
	<Resizable.Panel defaultSize={288} minSize={240} maxSize={440} unit="px" collapsible>
		...
	</Resizable.Panel>
</Resizable.Group>
```

An editor above a terminal, in percent of the group, with a grip on the handle:

```svelte
<Resizable.Group direction="vertical">
	<Resizable.Panel minSize={20}>...</Resizable.Panel>
	<Resizable.Handle aria-label="Resize terminal" grip="near" />
	<Resizable.Panel defaultSize={35} minSize={15} maxSize={80} collapsible>...</Resizable.Panel>
</Resizable.Group>
```

With `collapsedSize` a collapsed panel keeps a strip, such as a terminal that keeps its tab header, and a tab in that header opens it again:

```svelte
<script>
	let collapsed = $state(false);
</script>

<Resizable.Group direction="vertical">
	<Resizable.Panel minSize={96} unit="px">...</Resizable.Panel>
	<Resizable.Handle aria-label="Resize terminal" />
	<Resizable.Panel
		defaultSize={240}
		minSize={120}
		unit="px"
		collapsible
		collapsedSize={36}
		bind:collapsed
	>
		<Tabs.Root value="terminal">
			<Tabs.List size="sm" aria-label="Terminal panel">
				<Tabs.Trigger value="terminal" onclick={() => (collapsed = false)}>Terminal</Tabs.Trigger>
			</Tabs.List>
			...
		</Tabs.Root>
	</Resizable.Panel>
</Resizable.Group>
```

A group nests inside a panel of another, such as that split beside a file tree:

```svelte
<Resizable.Group>
	<Resizable.Panel defaultSize={28} minSize={18} maxSize={45}>...</Resizable.Panel>
	<Resizable.Handle aria-label="Resize files" />
	<Resizable.Panel>
		<Resizable.Group direction="vertical">...</Resizable.Group>
	</Resizable.Panel>
</Resizable.Group>
```

A button of your own collapses and expands a panel through `collapsed`, and the size animates:

```svelte
<script>
	let collapsed = $state(false);
</script>

<Button aria-expanded={!collapsed} onclick={() => (collapsed = !collapsed)}>Details</Button>
<Resizable.Panel defaultSize={288} unit="px" collapsible bind:collapsed>...</Resizable.Panel>
```

The group keeps no state between visits. To keep the size, store it from `onSizeChange` and pass it back as `size` on load, from a cookie when the page renders on the server:

```svelte
<Resizable.Panel
	defaultSize={288}
	unit="px"
	size={data.detailsSize}
	onSizeChange={(size) => (document.cookie = `details-size=${size}; path=/`)}
>
	...
</Resizable.Panel>
```

On a narrow screen a panel can open over the page as a sheet from the end edge instead. The page decides when, and owns the open state, so its own button opens the sheet below the width and collapses the panel above it:

```svelte
<script>
	import { Breakpoint, Button, Resizable } from '@paltaio/ui';

	const narrow = new Breakpoint('panel');
	let collapsed = $state(false);
	let sheetOpen = $state(false);

	function toggle() {
		if (narrow.below) sheetOpen = !sheetOpen;
		else collapsed = !collapsed;
	}
</script>

<Resizable.Group>
	<Resizable.Panel minSize={240} unit="px">
		<main>
			<Button onclick={toggle}>Details</Button>
			...
		</main>
	</Resizable.Panel>
	<Resizable.Handle class="details-handle" aria-label="Resize details" />
	<Resizable.Panel
		class="details"
		defaultSize={288}
		unit="px"
		collapsible
		bind:collapsed
		sheet={narrow.below}
		bind:sheetOpen
		label="Details"
	>
		...
	</Resizable.Panel>
</Resizable.Group>
```

`narrow.below` is `false` on the server and until the page mounts, so the panel starts in the group. To keep it out of the first paint on a narrow screen, hide the panel and its handle by their classes below the same width, the `panel` token's 960px:

```css
@media not all and (min-width: 960px) {
	:global(:is(.details, .details-handle)) {
		display: none;
	}
}
```

Slower springs for collapsing and expanding:

```svelte
<Resizable.Panel defaultSize={288} unit="px" collapsible duration={300}>...</Resizable.Panel>
```

An easing curve in place of the springs when the panel collapses and expands:

```svelte
<Resizable.Panel defaultSize={288} unit="px" collapsible duration={300} easing="ease-out">
	...
</Resizable.Panel>
```

On a narrow screen with tabs in the sheet, `autofocus` on the selected tab gives it the first focus when the sheet opens:

```svelte
<Tabs.Trigger value="files" autofocus={narrow.below && tab === 'files'}>Files</Tabs.Trigger>
```

## Resizable.Group

Renders a `<div>` that lays out its panels in a row or a column and fills its container: give the container a height. Attributes it does not name go to the `<div>`.

Leave one panel without a `defaultSize` to take the space the others leave. When every panel has one, the last panel takes it, and in development the group warns. Default sizes in percent that add up to more than 100 shrink to fit the group, and also warn in development.

| Prop        | Type                         | Default        | Notes                           |
| ----------- | ---------------------------- | -------------- | ------------------------------- |
| `direction` | `'horizontal' \| 'vertical'` | `'horizontal'` | Panels side by side, or stacked |
| `ref`       | `HTMLDivElement`             |                | Bindable                        |

## Resizable.Panel

| Prop                | Type                              | Default | Notes                                                                                                       |
| ------------------- | --------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| `defaultSize`       | `number`                          |         | The size until `size` is given or changes, and the size a double-click restores. Without it the panel fills |
| `size`              | `number`                          |         | Bindable. The size, from `defaultSize` until it changes                                                     |
| `onSizeChange`      | `(size: number) => void`          |         | Called when a drag ends, a key, or a double-click changes the size                                          |
| `minSize`           | `number`                          | `0`     | The smallest size. A panel that fills stops shrinking here too                                              |
| `maxSize`           | `number`                          |         | The largest size. Defaults to `100` in percent, and none in pixels                                          |
| `unit`              | `'px' \| '%'`                     | `'%'`   | The unit of the sizes: pixels, or percent of the group                                                      |
| `collapsible`       | `boolean`                         | `false` | A drag past the collapse point, Enter, and Home on the handle collapse it                                   |
| `collapsed`         | `boolean`                         | `false` | Bindable. Collapsed to `collapsedSize`                                                                      |
| `collapsedSize`     | `number`                          | `0`     | The size while collapsed, below `minSize`                                                                   |
| `onCollapsedChange` | `(collapsed: boolean) => void`    |         | Called when the handle collapses or expands it                                                              |
| `state`             | `ResizableState`                  |         | Bindable, read-only. What the panel is doing, from the transitions below                                    |
| `onStateChange`     | `(state: ResizableState) => void` |         | Called on every change of `state`, including the end of an animation                                        |
| `duration`          | `number`                          |         | Milliseconds the panel takes to expand, which scales its springs, and the sheet's slide                     |
| `easing`            | `string`                          |         | CSS easing function of collapsing and expanding, in place of the springs, and of the sheet                  |
| `sheet`             | `boolean`                         | `false` | Renders the panel as a sheet from the end edge, outside the group                                           |
| `sheetOpen`         | `boolean`                         | `false` | Bindable. Whether the sheet is open                                                                         |
| `onSheetOpenChange` | `(open: boolean) => void`         |         | Called when Escape or the backdrop closes the sheet, or `sheet` turns off while it is open                  |
| `label`             | `string`                          |         | Names the sheet. Defaults to the `panel` message of `Config` ("Panel")                                      |
| `ref`               | `HTMLDivElement`                  |         | Bindable                                                                                                    |

Renders a `<div>` with the panel's `id`, which gets the attributes it does not name, and inside it a `<div>` that holds the children in a flex column. Give a panel with a size one `defaultSize`; `size` and `collapsed` are for binding and storing them. A panel with no `defaultSize` takes the space left, and with `minSize` keeps at least that much. The sizes are all in `unit`.

`duration` times the panel's motion. Without it the springs follow `--palta-duration-panel`: an expand takes the whole of it, and a collapse, the edge springing back to a limit, or the edge of a panel a drag opens catching up with the pointer takes less. A long travel takes longer.

`easing` replaces the springs when the panel collapses or expands from a key, a click, a double-click, or a change to `collapsed`, and keeps their durations. A drag always moves on the springs. Without `easing` the sheet slides as a `Dialog` sheet does, and with it on that curve.

Collapsed to a `collapsedSize` above `0`, the content keeps its natural layout and the panel clips it, so a header at the top, or at the start, stays visible and takes clicks and focus.

A `defaultSize` or a `size` outside `minSize` and `maxSize` starts the panel at the nearest of the two, a `minSize` above `maxSize` holds it at `minSize`, and a `collapsedSize` not below `minSize` collapses it to `0`. In development a panel warns when `minSize` is above `maxSize`, or else when `defaultSize` is out of range, and when it is collapsible with a `collapsedSize` above `0` that is not below `minSize`.

With `sheet` the panel renders inside a `Dialog.Content` with `side="end"` while `sheetOpen` is true, and nothing while it is false. The `id` then goes to the `<div>` around the children, and the other attributes go unused.

`state` is `expanded` or `collapsed` at rest, `expanding` or `collapsing` while the size springs, `resizing` while a drag moves an open panel, and `peeking` while a drag pulls a collapsed panel out short of the expand point. The panel alone writes it; a value set from outside is put back, with a warning in development. The collapse point is halfway from `collapsedSize` to `minSize`, and the expand point three quarters of the way.

| From         | Trigger                                                                                         | To           |
| ------------ | ----------------------------------------------------------------------------------------------- | ------------ |
| `expanded`   | A drag moves the pointer 3px                                                                    | `resizing`   |
| `collapsed`  | A drag moves the pointer 3px                                                                    | `peeking`    |
| `resizing`   | The drag passes the collapse point                                                              | `collapsing` |
| `peeking`    | The drag passes the expand point                                                                | `expanding`  |
| `expanding`  | The drag goes back past the collapse point                                                      | `collapsing` |
| `collapsing` | The drag goes back past the expand point                                                        | `expanding`  |
| `collapsing` | The spring settles with the pointer down                                                        | `peeking`    |
| `expanding`  | The spring settles with the pointer down                                                        | `resizing`   |
| `resizing`   | Release, once an edge stretched past a limit has sprung back                                    | `expanded`   |
| `peeking`    | Release                                                                                         | `collapsing` |
| `expanded`   | Enter, Home, or `collapsed` set to `true`                                                       | `collapsing` |
| `collapsed`  | Enter, a click, the arrow key that grows it, End, a double-click, or `collapsed` set to `false` | `expanding`  |
| `collapsing` | Enter, or `collapsed` set to `false`                                                            | `expanding`  |
| `expanding`  | Enter, or `collapsed` set to `true`                                                             | `collapsing` |
| `collapsing` | The spring settles                                                                              | `collapsed`  |
| `expanding`  | The spring settles                                                                              | `expanded`   |

Where a change leaves the panel's length as it is, it goes straight to `expanded` or `collapsed`. Under reduced motion it is never `expanding` or `collapsing`: those steps go straight to `expanded` or `collapsed`, and a drag goes from `peeking` to `resizing` at the expand point and from `resizing` to `peeking` at the collapse point. A press during the spring holds the panel in its state until the pointer moves, which starts a drag from the collapsed or expanded state the spring was heading for.

## Resizable.Handle

| Prop   | Type                          | Default | Notes                                                                                                                                                                                                                                                                                  |
| ------ | ----------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `grip` | `'off' \| 'always' \| 'near'` | `'off'` | Two lines of three dots centered on the line, shown only while the panel is open. `off` renders none and `always` shows them. `near` shows them while the pointer is within 24px, the handle has keyboard focus, or a drag is on, and all the time where the primary pointer is coarse |
| `ref`  | `HTMLDivElement`              |         | Bindable                                                                                                                                                                                                                                                                               |

Renders a `<div role="separator">` between two panels, which gets the attributes it does not name, such as `aria-label`. It resizes the panel before it when that panel has a `defaultSize`, and otherwise the panel after it. A panel takes one handle, so the handle after a panel that already has one resizes the panel after it. Put it between the two panels it divides, and give one of them a `defaultSize`. Without a panel to resize it is a plain line, out of the tab order, with no name unless the app gives one. With a panel, its name defaults to the `resizePanel` message of `Config` ("Resize panel"); give it one that names the panel, such as "Resize terminal".

## Behavior

- Dragging the handle with a mouse, a finger, or a pen moves the line with the pointer, within `minSize`, `maxSize`, and the room the panels that fill leave above their own `minSize`. The pointer can leave the handle and the page while it drags.
- Past a limit the edge stretches at 0.3 of the pointer's travel, up to 12px, and springs back to the limit on release. Toward `minSize` of a collapsible panel it resists the same way, without the cap, and the content fades toward 0.6 opacity.
- A collapsible panel dragged past the collapse point springs shut to `collapsedSize` from where the edge is, at the pointer's speed, and keeps the size it had when the drag began. Once shut it opens again only past the expand point.
- A drag shows its size as it goes, and writes `size` and `collapsed` once, on release.
- While a handle drags, a layer covers the viewport: the resize cursor shows over the whole page, no text gets selected, and frames in the panels take no pointer events. Held at a limit, the cursor points the one way the handle can still move. In a modal dialog the layer is in the dialog.
- A double-click on the handle restores `defaultSize`. On a collapsed panel a click is enough: a press that does not move opens it on the expand spring. A press that does not move on an open panel changes nothing.
- The arrow keys along the group move the handle by 16px, or by 2% in percent: Left and Right in a horizontal group, Up and Down in a vertical one. They stop at `minSize` and `maxSize`, and the arrow that grows a collapsed panel opens it at its `minSize`. Home collapses a collapsible panel and takes any other to `minSize`, End goes to `maxSize` or as far as the room allows, and Enter collapses a collapsible panel and restores its size. With Alt, Control, or Meta held, the keys are left to the browser.
- In right-to-left text, set by `dir` on the group or an ancestor, a horizontal group lays out from the right. The arrows and the drag follow the layout: Left moves the handle left.
- Collapsing and expanding from the keys, a double-click, or a change to `collapsed` spring the size: a collapse settles without overshoot, and an expand passes its size by well under 1%. A change during the motion turns around from where the panel is.
- Under reduced motion every change is instant, also with `duration` set: the edge holds at a limit instead of stretching, and a drag still collapses and opens at the same points.
- Dragged out of a collapsed panel, the panel peeks out of `collapsedSize` from the first pixel at 0.3 of the pointer's travel, with its content faded and clipped, and the pill rides its edge and lengthens as it nears the expand point. Past that point the panel springs open at the pointer's speed to its `minSize`, or to the pointer once it is past `minSize`, catches up with the pointer, and then follows it; released short of that point, the peek springs shut. Under reduced motion the edge still follows the pointer, and the panel opens at once at that point.
- A collapsed panel is `collapsedSize` wide, or tall. At `0` its content is inert: out of the tab order and hidden from assistive technology. The handle stays at the panel's edge with a pill, 4px by 28px, centered on it; a click or a double-click, Enter, End, the arrow key that grows the panel, or a drag past the expand point opens it again. The pill fades in over the last part of the collapse and fades out as the panel opens. Collapsed to `0` at the outer edge of the group the line fades out, leaving the edge of the container, and the pill and the hit area lie inside the group. A drag that collapses the panel fades the line as the edge covers the last 30% of its way, and the line stays hidden while the drag holds the panel collapsed.
- `onSizeChange` and `onCollapsedChange` are called when the user changes the panel: once when a drag ends, if it changed, and on each key or double-click. Setting `size` or `collapsed` from outside does not call them.
- With `sheet`, the panel and its handle leave the group, and the panels that fill take its space. The sheet is a modal `Dialog.Content` from the end edge: Escape and a press on the backdrop close it, and focus goes back to the element that had it. The panel's content ends `--palta-dialog-safe-bottom` above the bottom of the sheet, clear of the device's bottom inset, while the sheet's fill runs on under it. Turning `sheet` off closes an open sheet.
- A group in a panel of another group works on its own: each handle resizes only its own panel. Put the nested group straight in the panel, and where the hit areas of its handles meet the outer handle's, its handles take the pointer.
- A press focuses the handle, for the keys, without a focus ring; the keyboard brings the ring back.
- Only the main button of a mouse starts a drag, and a second pointer is ignored while one drags. A cancelled pointer, a lost pointer capture, and the window losing focus end the drag where it is. The handle takes no touch gestures, so the page does not scroll under a finger that drags it.
- A panel always shows the size it asks for, whatever its content: text that does not wrap, tables, images, and elements with a minimum size of their own overflow its content box and are clipped by it.
- When the group gets smaller than the panels' sizes, a panel in percent keeps its share and a panel in pixels its size until the panels that fill are at their minimum. Then it gives way, below its own minimum when the group is too small for both. Its `size` keeps its value, so it grows back with the group. A collapsed panel stays collapsed.
- A `size` or `collapsed` set by the app during a drag gives way to the drag when it ends. One set during the spring of an expand or a collapse turns the spring toward it. A key pressed during the spring does the same.

## Accessibility

The handle follows the WAI-ARIA Window Splitter pattern. It has `role="separator"`, is in the tab order, and has `aria-orientation` (`vertical` between panels side by side), `aria-controls` pointing at the panel it resizes, and `aria-valuenow`, `aria-valuemin`, and `aria-valuemax` with that panel's size, smallest size, and largest size, in its unit. A collapsible panel's smallest size is its `collapsedSize`, as is its value while collapsed. A panel in pixels with no `maxSize` takes the length of the group as its largest size. `aria-valuetext` says the size with its unit, from the `pixels` and `percent` messages of `Config` ("288 pixels", "40 percent"), and the `collapsed` message ("Collapsed") while collapsed. A handle before the panel it resizes gets its values once that panel renders, after hydration on a page rendered on the server.

Name each handle after the panel it resizes, with `aria-label` or `aria-labelledby`, when a page has more than one. A sheet is a dialog named by `label`.

The line is `--palta-color-border-default`. The pill of a collapsed panel is `--palta-color-border-strong`, and `--palta-color-handle` while the pointer rests on it. A 3px bar shows over the line of an open panel: `--palta-color-border-strong` once the pointer rests on the handle for 120ms, and `--palta-color-handle-hover` with keyboard focus, which also draws the focus ring 2px outside the grip's place on the line, whether the grip shows or not. While a handle drags, its bar or pill is `--palta-color-handle-hover`. In forced colors mode the line and the bar take the text color.

## Styling hooks

- Group: `data-slot="resizable-group"`, `data-direction`.
- Panel: `data-slot="resizable-panel"`, `data-sized` when it has a `defaultSize`, and `data-state` with its `state`. Its children are in `data-slot="resizable-panel-content"`, a flex column. In a sheet the `Dialog.Content` has the class `palta-resizable-sheet`.
- Grip: `data-slot="resizable-grip"`, a `<span>` in the handle that fades out while the panel is collapsed.
- Handle: `data-slot="resizable-handle"`, `aria-orientation`, `data-dragging` while it drags, `data-pointer` after a press until a key or blur, `data-collapsed` while its panel is collapsed, `data-edge` (`start` or `end`) while its panel is collapsed to `0` at the outer edge of the group, `data-fading` while a drag fades its line there, `data-grip` with its `grip` unless `off`, and `data-near` while the pointer is within 24px of a `near` handle. The bar and the pill are its `::after`. The line is 1px; the hit area reaches 5px past it on each side, and 12px on a coarse pointer, over the panels, and takes no room. At the outer edge it reaches 10px inward, and 24px on a coarse pointer.
- Overlay: `data-slot="resizable-overlay"`, a `<div>` over the viewport while a handle drags, at the end of the `<body>` or of the `<dialog>` the handle is in, with `data-direction` of the group, and `data-limit` (`n`, `e`, `s`, or `w`) while the drag holds the handle at a limit.
