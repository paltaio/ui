# Reasoning

`Reasoning` is a model's thinking inside an assistant turn, behind a button that opens and closes it. While the thinking streams, the block is open and its label reads "Thinking"; when it ends, the label reads how long it took and the block closes. Its parts are `Reasoning.Root`, `Reasoning.Trigger`, and `Reasoning.Content`.

```js
import { Prose, Reasoning } from '@paltaio/ui';
```

The app renders the text, says when it streams, and passes the duration it measured from its own event timestamps. The component owns the label for each state, the duration's formatting, the open state, opening when a stream starts and closing when it ends, and the height animation.

## Examples

```svelte
<Reasoning.Root
	streaming={part.streaming}
	duration={part.endedAt - part.startedAt}
	data-message={part.id}
>
	<Reasoning.Trigger />
	<Reasoning.Content><Prose size="small">{@html part.html}</Prose></Reasoning.Content>
</Reasoning.Root>
```

A block loaded from history, with `streaming` false, renders closed with its duration.

### Your own label

Children of the trigger replace the label in every state, such as a summary of the thinking, or an elapsed time the app counts itself:

```svelte
<Reasoning.Trigger>{part.summary}</Reasoning.Trigger>
```

### Opening and closing yourself

With `auto={false}` a stream neither opens nor closes the block. Bind `open` to control it:

```svelte
<Reasoning.Root
	streaming={part.streaming}
	duration={part.duration}
	auto={false}
	bind:open={part.open}
>
	...
</Reasoning.Root>
```

To refuse a change, bind `open` to a getter and a setter: see [Open state](setup.md#open-state).

### In a transcript

Put the block in the assistant's `Message.Body` above the answer, and mark the block and the answer's text each with `data-message` inside a `MessageScroller`. The component announces nothing. Announce the turn through the MessageScroller `status`, such as "Assistant is replying", and not the thinking on its own.

## Reasoning.Root

Renders a `<div>`, which gets the attributes it does not name.

| Prop           | Type                      | Default                      | Notes                                                                              |
| -------------- | ------------------------- | ---------------------------- | ---------------------------------------------------------------------------------- |
| `streaming`    | `boolean`                 | `false`                      | The thinking is still arriving                                                     |
| `duration`     | `number`                  |                              | Milliseconds the thinking took, shown once `streaming` is false                    |
| `auto`         | `boolean`                 | `true`                       | Opens when a stream starts and closes when it ends                                 |
| `open`         | `boolean`                 | `streaming && auto` at mount | Bindable                                                                           |
| `onOpenChange` | `(open: boolean) => void` |                              | Called when the trigger, page search, or an automatic open or close changes `open` |
| `ref`          | `HTMLDivElement`          |                              | Bindable                                                                           |

## Reasoning.Trigger

Renders a `<button type="button">` holding the label and a chevron, which gets the attributes it does not name. Its children replace the label.

| Prop  | Type                | Default | Notes    |
| ----- | ------------------- | ------- | -------- |
| `ref` | `HTMLButtonElement` |         | Bindable |

The label, from the `Config` messages:

- while `streaming`: "Thinking" (`thinking`);
- after, with `duration`: "Thought for 12 seconds" (`thoughtFor`, with `{duration}` filled in);
- after, without `duration`: "Reasoning" (`reasoning`).

## Reasoning.Content

Takes the `hiddenUntilFound` and `ref` props of `Collapsible.Content`. It holds the children in one more `<div>`.

## Behavior

- A click or tap on the trigger, or Enter or Space while it has focus, opens or closes the content, with Collapsible's height animation. Closed content stays in the DOM, hidden until page search finds text in it.
- A block mounted with `streaming` true is open on the first render, with no animation. One mounted with `streaming` false is closed, unless `open` is passed.
- When `streaming` turns true, the block opens; when it turns false, the block closes with the height animation. Each calls `onOpenChange`.
- Once the reader opens or closes the block, by the trigger or by page search, streams leave it as the reader set it. A reader who closes it while it streams keeps it closed.
- When the stream ends while focus is inside the content, the block stays open and focus stays where it is.
- The duration reads in the `Config` locale: whole seconds under a minute, at least 1 ("1 second", "12 seconds"), then minutes and seconds ("1 minute, 4 seconds"), then hours and minutes ("1 hour, 5 minutes").
- While streaming, the label's color pulses between the secondary and primary text colors. Under reduced motion it stays at the secondary color.

## Accessibility

The trigger is a button with `aria-expanded` and `aria-controls`, following the WAI-ARIA disclosure pattern. Its name is the label; the chevron is hidden from assistive technology. A screen reader hears the new label, such as "Thought for 12 seconds", when the reader moves to the button.

No part is a live region or sets `aria-busy`, so streamed text is not read as it arrives. Closed content is out of the accessibility tree and the tab order. Links and controls in open content follow the trigger in the tab order.

In forced colors a hovered trigger has a `Highlight` line inside its box.

## Styling hooks

- Root: `data-slot="reasoning"`, `data-state` (`open` or `closed`), `data-streaming` while streaming, and `data-entering` while it fades in, in a `MessageScroller` with `motion`.
- Trigger: `data-slot="reasoning-trigger"`, `data-state`, `data-streaming`. Inside it: `reasoning-label` and `reasoning-chevron`.
- Content: Collapsible's `data-slot="collapsible-content"`, `data-state`, `data-animating`, `data-settled`, around `data-slot="reasoning-content"`.
- The trigger is as wide as its label, `--palta-control-sm` tall, and at least 44px under a coarse pointer, with no surface until hover. Its label starts at the block's inline start, and the hover fill reaches `--palta-space-2` past it on both sides. The chevron turns over `--palta-duration-panel`.
- The content is `--palta-color-content-secondary`, with a 1px `--palta-color-border-subtle` line at its inline start.
