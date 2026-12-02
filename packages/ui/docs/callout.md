# Callout

`Callout` is a message in the flow of the page about the state of what the reader is looking at: an error they can act on, a limit, a changed setting, or a request. It has a tone, a title, a body, up to two actions and an optional dismiss button. It takes the full width of its container and stays until the app removes it.

```js
import { Button, Callout } from '@paltaio/ui';
```

## Examples

An error that blocks the task in hand sets `alert`:

```svelte
<Callout tone="danger" alert title="Message not sent">
	The connection closed before the server replied.
	{#snippet actions()}
		<Button size="sm" onclick={retry}>Try again</Button>
	{/snippet}
</Callout>
```

Give it up to two buttons, both `size="sm"`; the component does not resize them. They sit at the end of the line while the whole text fits on one line beside them. Otherwise they move under the text, at its start, and the text takes the full width:

```svelte
<Callout tone="info" title="This session uses an older configuration" heading={3}>
	Skills and servers changed after it started. Fork it to use the current set.
	{#snippet actions()}
		<Button size="sm" onclick={fork}>Fork with current</Button>
	{/snippet}
</Callout>
```

Without a title, the body takes the title's color:

```svelte
<Callout tone="warning">This session is read-only while another device edits it.</Callout>
```

`variant="surface"` draws a card with an edge in place of the tint, with the tone in the icon and the standard buttons:

```svelte
<Callout variant="surface" tone="danger" title="build-01 is offline">
	Its sessions are paused.
	{#snippet actions()}
		<Button size="sm" onclick={reconnect}>Reconnect</Button>
		<Button size="sm" variant="danger" onclick={remove}>Remove host</Button>
	{/snippet}
</Callout>
```

To make the callout narrower, size its container.

### Dismiss

`onDismiss` adds a Dismiss button. The callout does not remove itself: hide it in `onDismiss`, and decide there whether it comes back later.

```svelte
{#if asking}
	<Callout title="Get notified when a session needs you" onDismiss={() => (asking = false)}>
		A notification shows when a session waits for an answer.
		{#snippet actions()}
			<Button size="sm" onclick={ask}>Turn on notifications</Button>
		{/snippet}
	</Callout>
{/if}
<Input aria-label="Message" />
```

When focus is in the callout at the press, it moves before `onDismiss` runs. It goes to the first element after the callout that Tab stops on and that takes focus, else the nearest one before it, else the closest ancestor with a `tabindex`. Inside a `<dialog>` the search stays in the dialog. When nothing takes focus, it stays where it is. Above, focus lands on the Message field. When focus is elsewhere at the press, as after a click in Safari, which does not focus a button on click, it stays where it is.

When a better place exists, such as the composer or the list the callout sat above, name it with `focusAfterDismiss`. It is called at the press, and only when focus is in the callout. It can return an element rendered after the callout mounted:

```svelte
<Callout
	title="Get notified when a session needs you"
	onDismiss={hide}
	focusAfterDismiss={() => composerElement}
>
	{#snippet actions()}
		<Button size="sm" onclick={ask}>Turn on notifications</Button>
	{/snippet}
</Callout>
```

When it returns nothing, or an element that does not take focus, the default order applies. `focusAfterDismiss={false}` leaves focus where it is, for an `onDismiss` that moves it itself.

Dismiss suits requests and information the reader cannot act on. Leave Dismiss off a danger callout that blocks the task, and remove the callout when the state behind it changes.

## Props

| Prop                | Type                                                        | Default     | Notes                                                                                |
| ------------------- | ----------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `tone`              | `'neutral' \| 'info' \| 'success' \| 'warning' \| 'danger'` | `'neutral'` | The icon and its color, the word read before the text, and the colors of the box     |
| `variant`           | `'soft' \| 'surface'`                                       | `'soft'`    | `soft` is the tone's tint; `surface` is a card with an edge and standard buttons     |
| `title`             | `string`                                                    |             | Says what happened                                                                   |
| `children`          | `Snippet`                                                   |             | The body. May hold links, `<code>`, `Kbd`, a `<time>` and paragraphs                 |
| `heading`           | `2 \| 3 \| 4 \| 5 \| 6`                                     |             | Renders the title as a heading of that level. Without it, a `<p>`. Only with `title` |
| `icon`              | icon data \| `null`                                         |             | Replaces the tone's icon, in the tone's color; `null` shows none                     |
| `actions`           | `Snippet`                                                   |             | Up to two buttons with `size="sm"`                                                   |
| `onDismiss`         | `() => void`                                                |             | Renders the Dismiss button. Called once per press, after any focus move              |
| `focusAfterDismiss` | `(() => HTMLElement \| null \| undefined) \| false`         |             | Where focus goes on dismiss, or `false` to leave focus where it is                   |
| `alert`             | `boolean`                                                   | `false`     | Puts `role="alert"` on the root                                                      |
| `class`             | `ClassValue`                                                |             | Goes to the root, after `palta-callout`                                              |
| `ref`               | `HTMLDivElement`                                            |             | Bindable                                                                             |

Renders a `<div>` around a content `<div>` that holds the icon, a main `<div>` with the text and then the actions, and the Dismiss button. The title, body, actions and Dismiss button render only when given. Other attributes, except `role`, go to the root.

`soft`, the default, runs from the tone's tint, such as `--palta-color-tone-info-tint`, at the top to `--palta-color-tone-info-tint-faded` at the bottom, with `--palta-shadow-tone-info-tint-edge`: the lit top and a 1px ring in the tint, both inside the box. `surface` is `--palta-callout-card`, which is `--palta-color-surface-card`, with `--palta-shadow-edge-subtle`, the lit top and a `--palta-color-border-subtle` ring, over `--palta-shadow-field`; in the danger tone the card is `--palta-color-tone-danger-card` and the edge `--palta-shadow-tone-danger-card-edge`. The corners are `--palta-radius-md` plus the 8px inset, so the buttons' corners nest in them.

Inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a ToolCall, a Question, another Callout or a bubble it draws no edge; its fill stays. A plain `Table` in the body stays inside the callout's padding.

The icon is the tone's filled glyph at `--palta-icon-md` in the tone's status color, such as `--palta-color-status-info`, centered on the first line. Neutral and info share the info glyph. Text is at the small size on an 18px line, the title in medium weight. In a soft callout it is in the tone's ink, such as `--palta-color-tone-info-ink`, the body after a title in the lighter `--palta-color-tone-info-ink-muted`, and inline `code` in that body back in the ink; neutral's inks are the primary and secondary text colors. In a surface callout the text is `--palta-color-content-primary`, and the body after a title `--palta-color-content-secondary`, with inline `code` in the primary color. The body runs on from the title on the same line; in a callout under 30rem wide the title takes its own line. A body of paragraphs starts on the line under the title, with no space between paragraphs. Long words break, and the title and the body wrap so that the last line does not hold one word alone where the browser has `text-wrap-style: pretty` or `balance`. Inline `code` is set at 0.9em.

In a soft callout, a soft Button in `actions` is the tint stepped 10% toward the ink, `--palta-color-tone-info-fill`, then `-fill-hover` (14%) under a hovering pointer and `-fill-press` (18%) while pressed, with its label in the ink; a `danger-soft` Button looks the same. Its edge is `--palta-shadow-tone-info-raised`, the lit top and a 1px ring in `--palta-color-tone-info-edge`, at rest and pressed. Primary and danger Buttons take `--palta-shadow-solid-inset`, the lit top and a `--palta-color-edge-rim` rim, both inside the box, at rest, pressed and open. In an info, success, warning or danger callout a primary Button is the tone's solid, such as `--palta-color-tone-warning-solid`, with `--palta-color-tone-warning-on-solid` text, and steps 12% toward the primary text color, `--palta-color-tone-warning-solid-hover`, on hover and while pressed; a danger Button in a danger callout is the same fill. A neutral callout keeps the accent. The Dismiss button and ghost Buttons in `actions` are in the muted ink, and the ink on `-fill-hover` and `-fill-press` when hovered and pressed. A surface callout leaves its Buttons and its Dismiss button as Button draws them everywhere else.

A one-line callout is 44px tall, with its buttons 8px from the top and bottom edges. The icon starts 15px from the start edge, and text without a button after it ends 15px from the end edge. A trailing action, or the Dismiss button, ends 8px from the end edge, as far as it sits from the top and bottom, so its 6px corners nest in the callout's 14px ones; the Dismiss glyph ends 15px from the end. Actions that drop under the text start at its column 8px below it and sit 8px from the bottom. A coarse pointer gets a 40px hit area around the Dismiss button. The focus ring is the 2px ring of every control, 2px outside the button, so 4px of the callout's fill stays between it and the edge. In forced colors the edge is drawn as an outline, except inside one of those boxes, whose edge is the only line.

## Accessibility

A callout on the page when it loads is read in place as text, with a heading when `heading` is set. Without `alert` it has no role and is not a live region, and it does not take focus when it mounts.

The tone is in words as well as color and shape: a visually hidden word starts the title, or the body without a title, as "Warning: Rate limited". Neutral has no word. The icon is hidden from assistive technology. The words come from the `calloutInfo`, `calloutSuccess`, `calloutWarning` and `calloutDanger` messages of `Config`.

Inserted while the reader works, only `role="alert"` is announced reliably. Use `alert` for an error that blocks the task in hand. Announce anything else from a status region that stays mounted, visually hidden, and leave the callout silent:

```svelte
<p class="visually-hidden" role="status">{status}</p>
{#if update}
	<Callout tone="info" title="An update is ready">Restart the app to install it.</Callout>
{/if}
```

To move focus to a callout right after the reader's own action, such as a submit, give it `tabindex="-1"` and call `ref.focus()` in the handler. Do not move focus to a callout on page load.

The Dismiss button is named by the `dismiss` message and described by the title when there is one. Tab reaches the actions, then Dismiss. Escape does nothing.

## Writing the copy

- The title says what happened, in a few words: "Message not sent", "Rate limited".
- The body says what to do next, or when the state changes: "Requests resume at 2:05 PM."
- Name the action by what it does: "Try again", "Fork with current".

## Styling hooks

- `data-slot` on each part: `callout`, `callout-content`, `callout-icon`, `callout-main`, `callout-text`, `callout-title`, `callout-tone`, `callout-body`, `callout-actions`, `callout-dismiss`.
- Root: `data-tone`, `data-variant`, `data-dismissible` while `onDismiss` is set, `data-actions` while `actions` is set, `data-framed` while it sits inside a box and draws no edge.
- `--palta-callout-tone` on the root holds the tone's status color, used by the icon.
- `--palta-callout-card` and `--palta-callout-card-edge` on the root hold the fill and the edge shadow of a surface callout.
