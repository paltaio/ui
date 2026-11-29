# Tooltip

`Tooltip` shows a short text next to a control while the pointer rests on it or it has keyboard focus. Its parts are `Tooltip.Provider`, `Tooltip.Root`, `Tooltip.Trigger`, and `Tooltip.Content`.

```js
import { Button, Kbd, Tooltip } from '@paltaio/ui';
import { iconEdit, iconSearch } from '@paltaio/ui/icons';
```

## Examples

`Tooltip.Trigger` renders a `<button>`. To put the tooltip on a `Button`, or any other element, render it from the `child` snippet and spread `props` onto it:

```svelte
<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" icon={iconEdit} aria-label="Edit" />
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content>Edit</Tooltip.Content>
</Tooltip.Root>
```

A shortcut goes in the content as `Kbd`, and on the trigger as `aria-keyshortcuts`:

```svelte
<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button {...props} icon={iconSearch} aria-keyshortcuts="Control+K">Search</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content side="bottom">Search files <Kbd>Ctrl</Kbd> <Kbd>K</Kbd></Tooltip.Content>
</Tooltip.Root>
```

For a shortcut bound with [`hotkey()`](hotkeys.md), take both from it, so they show the keys in force:

```svelte
<script lang="ts">
	const searching = hotkey(search, openSearch);
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			<Button {...props} icon={iconSearch} aria-keyshortcuts={searching.keyshortcuts}>
				Search
			</Button>
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content side="bottom">Search files <Kbd hotkey={search} /></Tooltip.Content>
</Tooltip.Root>
```

Open state you control:

```svelte
<script>
	let open = $state(false);
	let seen = $state(false);

	function markSeen(value) {
		if (value) seen = true;
	}
</script>

<Tooltip.Root bind:open onOpenChange={markSeen}>...</Tooltip.Root>
```

## Tooltip.Provider

Sets the delays for the tooltips inside it. Without a provider, tooltips use the defaults below and share one skip-delay window across the app. Wrap a toolbar or the whole app in one to change them.

| Prop                | Type     | Default | Notes                                                                                     |
| ------------------- | -------- | ------- | ----------------------------------------------------------------------------------------- |
| `delayDuration`     | `number` | `500`   | Milliseconds from the pointer entering a trigger to the tooltip opening                   |
| `skipDelayDuration` | `number` | `300`   | Milliseconds after a tooltip closes during which the next opens at once; `0` turns it off |

## Tooltip.Root

Renders no element.

| Prop            | Type                      | Default | Notes                                                    |
| --------------- | ------------------------- | ------- | -------------------------------------------------------- |
| `open`          | `boolean`                 | `false` | Bindable                                                 |
| `onOpenChange`  | `(open: boolean) => void` |         | Called when the tooltip opens or closes from interaction |
| `delayDuration` | `number`                  |         | Overrides the provider's delay for this tooltip          |
| `disabled`      | `boolean`                 | `false` | Keeps the tooltip closed                                 |

## Tooltip.Trigger

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

`props` holds `aria-describedby`, `data-state`, and an attachment that adds the event listeners. Your element keeps its own event handlers. Pass an extra `aria-describedby` to `Tooltip.Trigger`, which merges it with the tooltip's id; one set on the child element replaces the tooltip's.

## Tooltip.Content

| Prop         | Type                                     | Default    | Notes                                                   |
| ------------ | ---------------------------------------- | ---------- | ------------------------------------------------------- |
| `side`       | `'top' \| 'right' \| 'bottom' \| 'left'` | `'top'`    | Flips to the opposite side when there is no room        |
| `align`      | `'start' \| 'center' \| 'end'`           | `'center'` | Alignment along the side                                |
| `sideOffset` | `number`                                 | `6`        | Distance from the trigger in pixels                     |
| `to`         | `HTMLElement \| string`                  |            | Element, or selector, the content renders at the end of |
| `ref`        | `HTMLDivElement`                         |            | Bindable                                                |

The content is at most `--palta-measure-tooltip` (280px) wide and wraps longer text. It stays 8px inside the viewport, shifting along its side to do so. `start` and `end` follow the direction set on `Config`. Without `to`, the content renders at the end of the open `Dialog.Content` it is in, so it shows above the dialog's backdrop, or else at the end of `document.body`. Content rendered into `document.body` takes the theme, font, and direction of the page; set `to` to an element inside a `data-theme` or `dir` subtree to keep that subtree's.

## Behavior

- The tooltip opens after the delay when a mouse or pen pointer rests on the trigger, and at once when the trigger gets keyboard focus. Focus from a click or a tap opens nothing, and touch never opens a tooltip. Focus moved by a script, such as a dialog focusing its first control, opens nothing until a key is released on the trigger.
- After one tooltip closes, the next one opens without the delay for `skipDelayDuration`. One tooltip per provider is open at a time.
- It closes when the pointer leaves the trigger and the content, when the trigger loses focus, when the trigger is pressed, when Escape is pressed, and when a container of the trigger scrolls.
- The pointer can move from the trigger onto the content without closing it, so its text can be read and selected. The gap of `sideOffset` between them counts as part of the content: the pointer can rest there, and leaving the trigger in any other direction closes the tooltip at once.
- While closed, the content is not in the DOM. On close it stays until its exit animation ends. The tooltip's Escape and scroll listeners stop when it closes, and position updates stop when the content leaves the DOM.

## Accessibility

The content has `role="tooltip"` and an id. While it is open, the trigger's `aria-describedby` points at it, so screen readers read the tooltip as the trigger's description after its name.

The tooltip is a description and never the trigger's name: the trigger needs a name of its own, such as `aria-label` on an icon-only `Button`, because the content is gone while closed. When the tooltip text is the same as the trigger's name, as in `aria-label="Edit"` with the tooltip `Edit`, the trigger gets no `aria-describedby`, so the name is read once. The comparison ignores case and extra whitespace, and reads the name from `aria-labelledby`, `aria-label`, or the trigger's text.

Keep tooltip text short. Put no links or buttons in it: keyboard focus never reaches the content.

## Styling hooks

- Trigger: `data-state="open"` or `"closed"`; the default `<button>` has `data-slot="tooltip-trigger"`. The default button has no look of its own: no margin, padding, border, or fill, and the font and color of its parent. Disabled, its text is `--palta-color-content-disabled`.
- Content: `data-slot="tooltip-content"`, `data-state`, `data-side` and `data-align` with the placement after flipping. Its `::before` is the transparent box over the gap to the trigger; leave it unstyled. In forced colors it has a 1px `CanvasText` edge inside its box.
- The content fades in with a few pixels of travel from the trigger's side, and fades out. Under reduced motion both are instant.
- Closing content runs the empty `palta-tooltip-exit` animation for as long as it closes, and leaves the DOM when it ends. An `animation` set on the content replaces it, and closed content then stays in the DOM: on `[data-state='closed']`, add `palta-tooltip-exit` to your list with the closing duration, as in `animation: my-exit 150ms, palta-tooltip-exit 150ms`.
