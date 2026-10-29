# Tabs

`Tabs` switches between panels in one place, such as the files, terminal, and events of a side panel, or the sections of a settings page. In its `segmented` look it also picks a range, such as Day, Week, or Month. Its parts are `Tabs.Root`, `Tabs.List`, `Tabs.Trigger`, and `Tabs.Content`.

```js
import { Badge, Button, Icon, Tabs } from '@palta/ui';
import { iconConsole, iconFiles } from '@palta/ui/icons';
```

## Examples

Each `Tabs.Trigger` selects the `Tabs.Content` with the same `value`. Icons and badges go in the trigger's children:

```svelte
<script>
	let panel = $state('files');
</script>

<Tabs.Root bind:value={panel}>
	<Tabs.List size="sm" aria-label="Panel">
		<Tabs.Trigger value="files"><Icon icon={iconFiles} />Files</Tabs.Trigger>
		<Tabs.Trigger value="terminal"><Icon icon={iconConsole} />Terminal</Tabs.Trigger>
		<Tabs.Trigger value="events">
			Events
			<Badge>3<span class="hidden-text"> events</span></Badge>
		</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="files">...</Tabs.Content>
	<Tabs.Content value="terminal" keepMounted>...</Tabs.Content>
	<Tabs.Content value="events">...</Tabs.Content>
</Tabs.Root>
```

Sections of a settings page, in a list beside their panels:

```svelte
<Tabs.Root bind:value={section} orientation="vertical">
	<Tabs.List aria-label="Settings">
		<Tabs.Trigger value="general">General</Tabs.Trigger>
		<Tabs.Trigger value="snapshots">Snapshots</Tabs.Trigger>
		<Tabs.Trigger value="access">Access</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="general">...</Tabs.Content>
	<Tabs.Content value="snapshots">...</Tabs.Content>
	<Tabs.Content value="access">...</Tabs.Content>
</Tabs.Root>
```

A range picker in the segmented look, as tall as a `Button` of the same size:

```svelte
<Tabs.Root bind:value={range}>
	<Tabs.List variant="segmented" size="sm" aria-label="Range">
		<Tabs.Trigger value="day">Day</Tabs.Trigger>
		<Tabs.Trigger value="week">Week</Tabs.Trigger>
		<Tabs.Trigger value="month">Month</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="day">...</Tabs.Content>
	<Tabs.Content value="week">...</Tabs.Content>
	<Tabs.Content value="month">...</Tabs.Content>
</Tabs.Root>
```

A long row of tabs in the glide look, which slides the selected tab to the middle of its track:

```svelte
<Tabs.Root bind:value={section}>
	<Tabs.List variant="glide" size="sm" aria-label="Deployment">
		<Tabs.Trigger value="overview">Overview</Tabs.Trigger>
		<Tabs.Trigger value="deployments">Deployments</Tabs.Trigger>
		<Tabs.Trigger value="logs">Logs</Tabs.Trigger>
		<Tabs.Trigger value="snapshots">Snapshots</Tabs.Trigger>
		<Tabs.Trigger value="tokens">Access tokens</Tabs.Trigger>
		<Tabs.Trigger value="hooks">Webhooks</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="overview">...</Tabs.Content>
	...
</Tabs.Root>
```

A vertical glide list scrolls a column the same way once the root has a height, such as `<Tabs.Root orientation="vertical" style="block-size: 240px">`.

With `activation="manual"` the arrow keys only move focus, and Enter or Space selects the focused tab:

```svelte
<Tabs.Root bind:value={panel} activation="manual">...</Tabs.Root>
```

To use a `Button`, or another button of your own, render it from the `child` snippet and spread `props` onto it:

```svelte
<Tabs.Trigger value="terminal">
	{#snippet child({ props })}
		<Button {...props} variant="ghost" icon={iconConsole}>Terminal</Button>
	{/snippet}
</Tabs.Trigger>
```

A different timing for the indicator:

```svelte
<Tabs.List duration={300} easing="cubic-bezier(0.05, 0.7, 0.1, 1)" aria-label="Panel">
	...
</Tabs.List>
```

The list draws no rule beside the tabs. Draw one on the element around it, such as a panel header:

```css
.panel-header {
	box-shadow: inset 0 -1px 0 var(--palta-color-border-default);
}
```

## Tabs.Root

Renders a `<div>`, which gets the attributes it does not name.

| Prop            | Type                         | Default        | Notes                                                              |
| --------------- | ---------------------------- | -------------- | ------------------------------------------------------------------ |
| `value`         | `string`                     |                | Required. Bindable. The `value` of the selected tab                |
| `onValueChange` | `(value: string) => void`    |                | Called when a click or a key selects another tab                   |
| `orientation`   | `'horizontal' \| 'vertical'` | `'horizontal'` | A vertical list moves with Up and Down and sits beside the panels  |
| `activation`    | `'automatic' \| 'manual'`    | `'automatic'`  | Whether the arrow keys select the tab they reach, or only focus it |
| `ref`           | `HTMLDivElement`             |                | Bindable                                                           |

## Tabs.List

| Prop       | Type                               | Default  | Notes                                                                                                                                                      |
| ---------- | ---------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant`  | `'line' \| 'segmented' \| 'glide'` | `'line'` | A line under the selected tab, a raised pill in a track, or a pill in a track that slides                                                                  |
| `size`     | `'sm' \| 'md'`                     | `'md'`   | Tabs 28px and 32px tall, the `Button` heights                                                                                                              |
| `duration` | `number`                           |          | Milliseconds the indicator slides to a newly selected tab. In `glide`, the base the pill and the slide scale from, in place of `--palta-duration-moderate` |
| `easing`   | `string`                           |          | CSS easing function of the slide. Not used by `glide`                                                                                                      |
| `ref`      | `HTMLDivElement`                   |          | Bindable. The `role="tablist"` element                                                                                                                     |

Attributes it does not name, such as `aria-label` and `class`, go to the `role="tablist"` element. A horizontal `line` list renders inside a `ScrollArea` that fills the width of its container, and a `glide` list renders inside one in either orientation.

## Tabs.Trigger

| Prop       | Type                   | Default | Notes                                                                        |
| ---------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `value`    | `string`               |         | Required. The `value` of the panel it selects                                |
| `disabled` | `boolean`              | `false` | Skipped by the arrow keys and not selected by a click                        |
| `child`    | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`      | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

`props` holds `id`, `role`, `aria-selected`, `aria-controls`, `tabindex`, `disabled`, `data-state`, `data-disabled`, and an attachment that adds the click and key listeners. Your element keeps its own event handlers. Spread `props` onto a `<button>`, or a component that renders one, so Enter and Space work.

## Tabs.Content

| Prop          | Type             | Default | Notes                                                             |
| ------------- | ---------------- | ------- | ----------------------------------------------------------------- |
| `value`       | `string`         |         | Required. The `value` of the tab that shows it                    |
| `keepMounted` | `boolean`        | `false` | Keeps the panel in the DOM, hidden, while another tab is selected |
| `ref`         | `HTMLDivElement` |         | Bindable                                                          |

Attributes it does not name go to the panel `<div>`, except `id`, `role`, `tabindex`, and `hidden`, which it sets.

## Behavior

- A click selects a tab. Enter and Space click the focused tab, so they select it too.
- The list is one stop in the tab order: Tab moves to the selected tab, and Tab again moves into its panel. When the selected tab is disabled or missing, the first enabled tab takes the stop.
- Arrow Right and Arrow Left move to the next and previous tab, Arrow Down and Arrow Up in a vertical list, and both wrap around at the ends. Home and End move to the first and last tab. Disabled tabs are skipped. With Alt, Control, or Meta held, the keys are left to the browser.
- In right-to-left text Arrow Left moves to the next tab, which is laid out to the left. The direction comes from the `dir` attribute on the list or an ancestor.
- With `automatic` activation, the tab the arrow keys reach is selected. With `manual`, it only takes focus.
- `onValueChange` is called when a click or a key selects another tab. Setting `value` from outside does not call it.
- Only the selected tab's panel is in the DOM, so state inside a panel, such as a typed value or a scroll position, resets each time it shows. A panel with `keepMounted` stays in the DOM with `hidden` and keeps its state.
- A panel that holds nothing Tab stops on has `tabindex="0"`, so Tab reaches it. A panel that holds a link, a button, a field, or other tabbable content has no `tabindex`, and Tab goes to that content. The panel updates this as its content changes.
- The indicator is a 2px line under the selected tab in `line`, beside it at the inline start in a vertical list, and a pill behind it in `segmented`, in `--palta-color-control-fill-on` with a lit top edge and no ring of its own. It slides to a newly selected tab over `--palta-duration-quick` with `--palta-ease-standard`; `duration` and `easing` on `Tabs.List` change them. A change during the slide continues from where the indicator is.
- The line slides by `translate` and `scale` only. The pill slides by `translate` and takes the size of the segment, so its corners and lit top edge keep their shape.
- In `glide`, a raised pill springs to the selected tab: the edge facing it moves first and passes it a little, and the other edge follows, so the pill stretches across the gap and settles on the tab. The row, or the column of a vertical list, slides at the same time until the selected tab sits in the middle of the track, as near as the ends allow, and each end of the track fades while tabs go on past it. A change during the slide carries on from where the pill and the row are.
- Pressing another tab in `glide` reaches the pill a few pixels toward it. Releasing on the tab selects it; Escape, or a release elsewhere, takes the pill back. The keys select without the reach, and the tab that takes focus slides to the middle.
- The timing of `glide` follows `--palta-duration-moderate`. `duration` replaces it and scales the pill and the slide alike, and the curves keep their shape. Under reduced motion the pill and the row move at once, and a press does not reach.
- A `glide` track shows no scrollbar. Touch and a trackpad still scroll it, as does the wheel in a vertical list and Shift with the wheel in a horizontal one.
- When the list or a tab changes size, from a resized container, a font that loads, or a label that changes, the indicator moves to the tab at once; in `glide`, a slide under way goes on to the tab's new place. Under reduced motion it always moves at once. It is out of the flow, so it moves no tab and no panel, and the first render shows it in place.
- A horizontal `line` list scrolls sideways when its tabs do not fit, with the fades of a `ScrollArea` and its scrollbar at 8px, below the labels. The viewport stays out of the tab order. A tab that the arrow keys, Home, or End reach scrolls into view clear of the edge fade, and so does a newly selected tab. Only the list scrolls, never the page. Segmented lists and vertical `line` lists do not scroll.

## Accessibility

The parts follow the WAI-ARIA Tabs pattern. The list has `role="tablist"`, and `aria-orientation="vertical"` when vertical; give it an `aria-label` that names what the tabs switch. Each trigger has `role="tab"`, `aria-selected`, and `aria-controls` pointing at its panel while the panel is in the DOM. Each panel has `role="tabpanel"` and `aria-labelledby` pointing at its tab, which names it. The ids come from the root and the encoded `value`, so a value may hold spaces.

A badge or a mark in a trigger is part of the tab's name. Give a count hidden text that says what it counts, such as "3 events", and give a status dot hidden text that names the state, since its color alone says nothing to a screen reader.

Disabled tabs have the `disabled` attribute. They stay in the list for screen readers, which announce them as unavailable.

Tab text is the secondary text color, and the primary text color when selected; the line indicator is the accent color. Against every theme surface, tab text is at least 8.0:1, selected tab text at least 10.7:1, or 8.1:1 on the segmented pill, and the line at least 14:1.

In forced colors a segmented list and a `glide` track have a `CanvasText` edge, the selected tab in either is `Highlight` with `HighlightText`, a disabled selected tab is `GrayText`, and the focus ring is `CanvasText` around the tab.

## Styling hooks

- Root: `data-slot="tabs"`, `data-orientation`. It is a flex column, or a row when vertical, and each panel grows to fill the rest of it. The list keeps its size whatever the panels hold.
- List: `data-slot="tabs-list"`, `data-variant`, `data-size`, `data-orientation`.
- Indicator: `data-slot="tabs-indicator"`, and `data-instant` before its first placement and from a jump to its tab without sliding, as on a resize, until the selected tab changes.
- Trigger: `data-state` (`active` or `inactive`), `data-disabled`; the default `<button>` has `data-slot="tabs-trigger"`.
- Content: `data-slot="tabs-content"`, `data-state`. A `display` set on a panel does not show it while another tab is selected.
- The default trigger inherits the font family and has no background or border; its height, inline padding, and font size follow `size`. Disabled, it takes `--palta-color-content-disabled`.
