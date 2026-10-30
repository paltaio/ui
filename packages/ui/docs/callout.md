# Callout

`Callout` is a message in the flow of the page about the state of what the reader is looking at: an error they can act on, a limit, a changed setting, or a request. It has a tone, a title, a body, up to two actions and an optional dismiss button. It takes the full width of its container and stays until the app removes it.

```js
import { Button, Callout } from '@palta/ui';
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

Give it up to two buttons, both `size="sm"`; the component does not resize them. On a callout 30rem wide or more they sit at the end of the first row; on a narrower one they move under the text:

```svelte
<Callout tone="info" title="This session uses an older configuration" heading={3}>
	Skills and servers changed after it started. Fork it to use the current set.
	{#snippet actions()}
		<Button size="sm" onclick={fork}>Fork with current</Button>
	{/snippet}
</Callout>
```

Without a title, the body is in the body size and the primary color:

```svelte
<Callout tone="warning">This session is read-only while another device edits it.</Callout>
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
| `tone`              | `'neutral' \| 'info' \| 'success' \| 'warning' \| 'danger'` | `'neutral'` | The icon, the fill, the edge, and the word read before the text                      |
| `title`             | `string`                                                    |             | Says what happened                                                                   |
| `children`          | `Snippet`                                                   |             | The body. May hold links, `<code>`, `Kbd`, a `<time>` and paragraphs                 |
| `heading`           | `2 \| 3 \| 4 \| 5 \| 6`                                     |             | Renders the title as a heading of that level. Without it, a `<p>`. Only with `title` |
| `icon`              | icon data \| `null`                                         |             | Replaces the tone's status icon; `null` shows none                                   |
| `actions`           | `Snippet`                                                   |             | Up to two buttons with `size="sm"`                                                   |
| `onDismiss`         | `() => void`                                                |             | Renders the Dismiss button. Called once per press, after any focus move              |
| `focusAfterDismiss` | `(() => HTMLElement \| null \| undefined) \| false`         |             | Where focus goes on dismiss, or `false` to leave focus where it is                   |
| `alert`             | `boolean`                                                   | `false`     | Puts `role="alert"` on the root                                                      |
| `class`             | `ClassValue`                                                |             | Goes to the root, after `palta-callout`                                              |
| `ref`               | `HTMLDivElement`                                            |             | Bindable                                                                             |

Renders a `<div>` around a content `<div>` that holds the icon, the text (the title over the body), the actions and the Dismiss button. The title, body, actions and Dismiss button render only when given. Other attributes, except `role`, go to the root.

The root has the `--palta-radius-lg` corners, a 12% fill of the tone and a 1px edge inside the box at 32% of the tone; neutral has the hover fill and the default border color. The icon is in the tone's status color at `--palta-icon-md`, centered on the first line. Text stays in the content colors on every tone: the title in the body size and medium weight, the body in the small size and the secondary color under a title. The body is at most 72 characters wide, and long words wrap. The Dismiss button sits 4px from the top and end edges. A coarse pointer gets a 40px hit area around it. The Dismiss button and Buttons in `actions` draw their focus ring inside their box, in their text color. In forced colors the edge is drawn as an outline.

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

- `data-slot` on each part: `callout`, `callout-content`, `callout-icon`, `callout-text`, `callout-title`, `callout-tone`, `callout-body`, `callout-actions`, `callout-dismiss`.
- Root: `data-tone`, `data-dismissible` while `onDismiss` is set, `data-actions` while `actions` is set.
- `--palta-callout-tone` on the root holds the tone color, used by the icon. On the info, success, warning and danger tones it also mixes the fill and the edge, at the strengths in `--palta-callout-fill` and `--palta-callout-edge`; neutral sets its own fill and edge.
