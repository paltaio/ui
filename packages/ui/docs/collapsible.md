# Collapsible

`Collapsible` shows and hides a section of content with a button, such as a settings group or a folder in a sidebar list. Its parts are `Collapsible.Root`, `Collapsible.Trigger`, and `Collapsible.Content`.

```js
import { Button, Collapsible, Icon } from '@paltaio/ui';
import { iconDown } from '@paltaio/ui/icons';
```

## Examples

`Collapsible.Trigger` renders a `<button>` with the browser's button styles removed. Put the section's header row in it and style it through `class`:

```svelte
<Collapsible.Root>
	<Collapsible.Trigger class="row">
		Network
		<Icon icon={iconDown} class="chevron" />
	</Collapsible.Trigger>
	<Collapsible.Content>
		<div class="body">...</div>
	</Collapsible.Content>
</Collapsible.Root>
```

The component draws no chevron. Rotate one with the trigger's `data-state`:

```css
.chevron {
	rotate: -90deg;
	transition: rotate var(--palta-duration-panel) var(--palta-ease-standard);
}

.chevron:dir(rtl) {
	rotate: 90deg;
}

[data-state='open'] > .chevron {
	rotate: 0deg;
}
```

To use a `Button`, or another button of your own, render it from the `child` snippet and spread `props` onto it:

```svelte
<Collapsible.Root>
	<Collapsible.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" icon={iconDown}>Advanced options</Button>
		{/snippet}
	</Collapsible.Trigger>
	<Collapsible.Content>...</Collapsible.Content>
</Collapsible.Root>
```

A different timing for one collapsible:

```svelte
<Collapsible.Content duration={400} easing="cubic-bezier(0.05, 0.7, 0.1, 1)">
	...
</Collapsible.Content>
```

Open state you control:

```svelte
<script>
	let open = $state(true);

	function remember(value) {
		localStorage.setItem('details-open', String(value));
	}
</script>

<Collapsible.Root bind:open onOpenChange={remember}>...</Collapsible.Root>
```

To refuse a change, such as a close while the section has unsaved edits, bind `open` to a getter and a setter: see [Open state](setup.md#open-state).

## Collapsible.Root

Renders a `<div>`, which gets the attributes it does not name.

| Prop           | Type                      | Default | Notes                                                                        |
| -------------- | ------------------------- | ------- | ---------------------------------------------------------------------------- |
| `open`         | `boolean`                 | `false` | Bindable                                                                     |
| `onOpenChange` | `(open: boolean) => void` |         | Called when the trigger opens or closes the content, or page search opens it |
| `disabled`     | `boolean`                 | `false` | Disables the trigger and keeps the open state                                |
| `ref`          | `HTMLDivElement`          |         | Bindable                                                                     |

## Collapsible.Trigger

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

`props` holds `aria-expanded`, `aria-controls`, `data-state`, `data-disabled`, `disabled`, and an attachment that adds the click listener. Your element keeps its own event handlers. Spread `props` onto a `<button>`, or a component that renders one, so Enter and Space work.

## Collapsible.Content

| Prop               | Type             | Default | Notes                                                               |
| ------------------ | ---------------- | ------- | ------------------------------------------------------------------- |
| `hiddenUntilFound` | `boolean`        | `true`  | Keeps closed content in the DOM for page search; `false` removes it |
| `duration`         | `number`         |         | Milliseconds of the height animation, both directions               |
| `easing`           | `string`         |         | CSS easing function of the height animation, both directions        |
| `ref`              | `HTMLDivElement` |         | Bindable                                                            |

Attributes it does not name go to the content `<div>`, except `id` and `hidden`, which it sets. The content renders its children inside one more `<div>`, which the height animation sizes.

## Behavior

- A click on the trigger, or Enter or Space while it has focus, opens or closes the content.
- Closed content stays in the DOM with `hidden="until-found"`. It takes no space, its controls are out of the tab order, and page search still finds its text: on a match the browser fires `beforematch`, and the content opens at once, without the height animation, so the match stays put while the page scrolls to it. In browsers without `hidden="until-found"` the attribute hides the content as plain `hidden` does, and page search skips it.
- With `hiddenUntilFound={false}`, closed content leaves the DOM after its closing animation. Page search does not find it, and state inside it, such as a typed value or a scroll position, resets on each open. Use it for heavy content in long lists of sections.
- Opening animates the height from 0 to the content's height. Open content can grow or shrink. Closing animates from the current height to 0, then hides the content. Closing while it opens, or opening while it closes, continues from the current height and takes only as long as the way back.
- Content that is open on the first render shows at full height with no animation. Under reduced motion it opens and closes at once.
- A disabled collapsible keeps its state: closed content stays closed, and page search skips it.

## Accessibility

The parts follow the WAI-ARIA disclosure pattern. The trigger is a button with `aria-expanded`, and `aria-controls` points at the content's id while the content is in the DOM. The content has no role; screen readers reach it in reading order after the trigger.

Give the trigger a name that says what it shows, such as the section title. When the trigger holds only an icon, add an `aria-label`.

## Styling hooks

- Root: `data-slot="collapsible"`, `data-state` (`open` or `closed`), `data-disabled` when disabled.
- Trigger: `data-state`, `data-disabled`; the default `<button>` has `data-slot="collapsible-trigger"`.
- Content: `data-slot="collapsible-content"`, `data-state`, `data-disabled`, `data-animating` while its height animates, and `data-settled` while it is open and at rest, or opened by page search. The `<div>` around its children has `data-slot="collapsible-inner"`.
- The default button has no look of its own: no margin, padding, border, or fill, and the font and color of its parent. Disabled, its text is `--palta-color-content-disabled`.
- The height opens and closes over `--palta-duration-panel` with `--palta-ease-standard`; `duration` and `easing` on `Collapsible.Content` change them. Content clips its overflow while it opens, closes, or is closed.
- Put padding, borders, and layout such as `display: grid` on an element inside `Collapsible.Content`. Padding or a border on the content stays visible while it is closed and at both ends of the animation, and a `display` on it overrides `hidden` and stops the height animation. A child selector such as `.content > *` reaches the inner `<div>`, not the elements inside it.
