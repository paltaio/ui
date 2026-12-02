# Message

`Message` is one turn in a transcript: who wrote it, when, what they wrote, and the buttons that act on it, such as copy, retry, and edit. Its parts are `Message.Root`, `Message.Header`, `Message.Author`, `Message.Time`, `Message.Body`, and `Message.Actions`.

```js
import {
	Button,
	CopyButton,
	Marker,
	Message,
	Prose,
	Reasoning,
	StatusBadge,
	Textarea,
	ToolCall
} from '@paltaio/ui';
import { iconEdit, iconRefresh } from '@paltaio/ui/icons';
```

The app renders the content, usually a `Prose`, and the buttons, and decides when a message streams. The component owns the article and its name, the layout of the parts on the message's side, the bubble surface, the time's formatting, the streaming mark, and how the actions row shows.

## Examples

The reader's own messages sit at the end in a bubble; the assistant's answers span the column:

```svelte
<Message.Root align="end" variant="bubble" label="You said" data-message={m.id}>
	<Message.Header>
		<Message.Time value={m.sentAt} />
	</Message.Header>
	<Message.Body><Prose>{@html m.html}</Prose></Message.Body>
	<Message.Actions reveal="hover">
		<Button size="sm" variant="ghost" icon={iconEdit} aria-label="Edit" onclick={() => edit(m)} />
	</Message.Actions>
</Message.Root>

<Message.Root streaming={reply.streaming} data-message={reply.id}>
	<Message.Header>
		<Message.Author>Assistant</Message.Author>
		<Message.Time value={reply.sentAt} />
	</Message.Header>
	<Message.Body><Prose>{@html reply.html}</Prose></Message.Body>
	{#if !reply.streaming}
		<Message.Actions>
			<CopyButton value={() => reply.text} />
			<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Retry" onclick={retry} />
		</Message.Actions>
	{/if}
</Message.Root>
```

Name every message. A message with a `Message.Author` is named by the author and the time; give one without a visible author a `label`, such as "You said".

Put a `StatusBadge` in the header for a state such as a failed send:

```svelte
<Message.Header>
	<Message.Author>You</Message.Author>
	<Message.Time value={m.sentAt} />
	<StatusBadge status="danger">Not sent</StatusBadge>
</Message.Header>
```

### Streaming

Set `streaming` while the text arrives. The body ends with a pulsing mark until it turns false. Render the actions once the stream ends, and announce the start and the end through the `status` of a `MessageScroller`, such as "Assistant is replying" and "Assistant replied".

### Actions on hover

Use `reveal="hover"` for the actions of older messages, and leave the latest message at the default, `reveal="always"`.

### Context menu

A message can be the area of a `ContextMenu`, through its trigger's `child`: `<Message.Root {...props}>`. While that menu is open the message has the hover fill, 6px corners and a 1px edge on its own box; pad the root to give its parts room inside the edge. See [ContextMenu](context-menu.md).

### Editing

The component has no edit mode. Swap the body's content for a `Textarea` with Save and Cancel, move focus to the text field, and back to the Edit button when the edit ends. Escape in the field cancels; Enter adds a new line:

```svelte
<Message.Body>
	{#if editing}
		<Textarea
			aria-label="Edit message"
			bind:value={draft}
			onkeydown={(event) => {
				// Safari fires the keydown that ends a composition after compositionend, with keyCode 229.
				if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) cancel();
			}}
			{@attach (node) => node.focus()}
		/>
		<Button size="sm" variant="ghost" onclick={cancel}>Cancel</Button>
		<Button size="sm" variant="primary" onclick={save}>Save</Button>
	{:else}
		<Prose>{@html m.html}</Prose>
	{/if}
</Message.Body>
```

To morph the bubble between its text size and the editor's size, run the swap inside a view transition where the browser has one and motion is not reduced. A `view-transition-name` must be unique in the page, or the browser skips the transition, so in a thread put the names only on the message being edited, from before the transition starts until it finishes. An attribute on `<html>` for the same time scopes the transition's styles and tells opening from closing:

```ts
import { flushSync } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';

let morphing = $state<string | null>(null);

function swap(id: string, opening: boolean, update: () => void) {
	if (prefersReducedMotion.current || typeof document.startViewTransition !== 'function') {
		update();
		return;
	}
	const root = document.documentElement;
	root.dataset.messageEdit = opening ? 'open' : 'close';
	morphing = id;
	flushSync();
	const transition = document.startViewTransition(() => flushSync(update));
	transition.finished.finally(() => {
		morphing = null;
		delete root.dataset.messageEdit;
	});
}
```

While `morphing` is the message's id, give its body, its text and its button rows their own `view-transition-name`, with one name shared by the paragraph and the `Textarea`, so each part moves on its own. Then:

- Hide the body's `::view-transition-old()` and `::view-transition-new()` and paint the bubble's surface on its `::view-transition-image-pair()`, so the box resizes with nothing stretched inside it. Animate its corners from the read radius under `[data-message-edit='open']` and from the editor's radius under `[data-message-edit='close']`.
- Give the paragraph a negative margin and an equal padding of the `Textarea`'s padding plus its border, so the text sits at the same offset in both snapshots, and pin the text's snapshots to the top-start corner with `block-size: 100%`, `object-fit: none` and `object-position: left top`.
- Fade the new button row in after the box grows; hide the old Cancel and Save row at once.
- Under `[data-message-edit]`, set `animation: none` on `::view-transition-group(root)`, `::view-transition-old(root)` and `::view-transition-new(root)`, so the rest of the page swaps at once.

### In a MessageScroller

Put `data-message` on each `Message.Root`, as in the examples above, so the scroller holds the message being read in place. For an agent turn whose body holds long parts that open and close, such as tool calls and reasoning, put `data-message` on those parts and on the text blocks between them instead of the root: `data-message` elements must not nest.

### Agent turn

An agent turn can hold a `Reasoning`, a `ToolCall`, a `Marker` and the answer's text in one body:

```svelte
<Message.Root streaming={turn.streaming}>
	<Message.Header>
		<Message.Author>Assistant</Message.Author>
	</Message.Header>
	<Message.Body>
		<Reasoning.Root
			streaming={turn.thinking}
			duration={turn.thoughtFor}
			data-message="{turn.id}-thought"
		>
			<Reasoning.Trigger />
			<Reasoning.Content><Prose>{@html turn.thought}</Prose></Reasoning.Content>
		</Reasoning.Root>
		<ToolCall.Root status={call.status} data-message={call.id}>
			<ToolCall.Trigger name={call.name}>{call.summary}</ToolCall.Trigger>
			<ToolCall.Content><ToolCall.Input code={call.input} language="json" /></ToolCall.Content>
		</ToolCall.Root>
		<Marker icon={iconRefresh} data-message="{turn.id}-model">Switched to the larger model</Marker>
		<Prose data-message="{turn.id}-answer">{@html turn.html}</Prose>
	</Message.Body>
</Message.Root>
```

When a call waits for approval, set `streaming` to false and announce the call's name followed by "needs approval", such as "read_file needs approval".

### A time outside a message

`Message.Time` works on its own, for example in a `Marker` between turns:

```svelte
<Marker>Session resumed <Message.Time value={resumedAt} /></Marker>
```

### Server rendering

The server formats times in its own time zone. Pass a `timeZone` in `format`, such as `'UTC'` or the user's zone, so the server and the browser show the same text:

```svelte
<Message.Time value={m.sentAt} format={{ hour: 'numeric', minute: '2-digit', timeZone }} />
```

## Message.Root

Renders an `<article>`, which gets the attributes it does not name.

| Prop        | Type                  | Default   | Notes                                                             |
| ----------- | --------------------- | --------- | ----------------------------------------------------------------- |
| `align`     | `'start' \| 'end'`    | `'start'` | The side the header, the body, and the actions sit on             |
| `variant`   | `'plain' \| 'bubble'` | `'plain'` | `plain` spans the message; `bubble` sits on a surface, see below  |
| `streaming` | `boolean`             | `false`   | Shows the streaming mark at the end of the body                   |
| `label`     | `string`              |           | Accessible name. Without it the author and the time name the root |
| `ref`       | `HTMLElement`         |           | Bindable                                                          |

## Message.Header

Renders a `<header>` above the body, a row on the message's side.

## Message.Author

Renders a `<span>` with the author's name. It must be inside a `Message.Root`. A root holds at most one `Message.Author` and one `Message.Time`; any other time in a message, such as an edit time in the body, is the app's own `<time>`.

## Message.Time

Renders a `<time>` with the instant as an ISO string in `datetime`, the formatted time as its text, and `dir="auto"`. An invalid date renders nothing.

| Prop     | Type                         | Default                                  | Notes                            |
| -------- | ---------------------------- | ---------------------------------------- | -------------------------------- |
| `value`  | `Date \| number`             |                                          | Required. A `Date` or epoch ms   |
| `format` | `Intl.DateTimeFormatOptions` | `{ hour: 'numeric', minute: '2-digit' }` | Formatted in the `Config` locale |
| `id`     | `string`                     |                                          | Outside a `Message.Root` only    |
| `ref`    | `HTMLTimeElement`            |                                          | Bindable                         |

## Message.Body

Renders a `<div>` around the content. It must be inside a `Message.Root`.

## Message.Actions

Renders a `<div>` below the body, a row on the message's side.

| Prop     | Type                  | Default    | Notes                                                       |
| -------- | --------------------- | ---------- | ----------------------------------------------------------- |
| `reveal` | `'always' \| 'hover'` | `'always'` | With `hover` and a mouse, shows on hover and keyboard focus |

`Message.Header`, `Message.Author`, `Message.Body`, and `Message.Actions` take `class`, a bindable `ref`, and the attributes of their element, except `id` on `Message.Author`.

## Behavior

- `align="end"` puts the header, the body, and the actions at the inline end of the message, which is the right in left-to-right text and the left in right-to-left text. Set `dir` on an element around the messages; `Config`'s `dir` writes nothing to the DOM.
- A plain body is as wide as the message. A bubble is as wide as its content, at most `--palta-message-bubble-max`, `80%` of the message by default. Set the property on the root or any element around it. A wide code block or table scrolls inside the body and never widens the message.
- Paragraphs, headings, and list items in a plain body wrap so that the last line does not hold one word alone where the browser has `text-wrap-style: pretty` or `balance`; a field in the body keeps the default wrap. A bubble wraps line by line.
- Inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a ToolCall, a Question, a Callout or another bubble, a bubble draws no edge and takes the sunken fill of a `CodeBlock`, `--palta-color-surface-base`. A bubble is a box for what it holds: a `CodeBlock`, a bare `Prose` `pre`, a `Callout` or a card `Table` in it draws no edge either, and a plain `Table` stays inside its padding.
- The time's text is `Intl.DateTimeFormat` with the `Config` locale and `format`, and updates when either changes. For a relative time such as "2m ago", use `Time` with `relative` and set `now` on `Config`; see Format.
- While `streaming` is set, the body ends with a small dot on a line of its own whose opacity pulses. Under reduced motion it stays still.
- `reveal="hover"` applies where the primary pointer is a mouse or a trackpad and no touch screen is present. There the row is transparent until the pointer is over the message, fading in and out over `--palta-duration-hover`, or until keyboard focus is inside the message, which shows it at once. A click on an action leaves no focus ring, so the row hides again when the pointer leaves. The row keeps its space and its buttons stay in the tab order. Everywhere else it shows at all times.
- Where the primary pointer is coarse, each `Button` directly in the actions row, also one rendered as a link with `href`, gets a hit area of at least 44 by 44 pixels at the same visual size, and the gap between buttons grows so the areas do not overlap.

## Accessibility

Each message is an `article`. Screen readers can move from message to message by article, and may switch to browse mode inside one. The article is named by `aria-labelledby` pointing at the author and the time, as in "Assistant 2:05 PM", or by `label`.

No part is a live region or sets `aria-busy`, so streamed text is never read out word by word. Announce discrete events through `MessageScroller`.

The message has no tab stop and handles no keys. Tab moves through the controls inside it in DOM order: header controls, links and code blocks in the body, then the actions. Icon buttons need an `aria-label`, as `Button` requires; the message's name gives them context, as in "Copy" inside "Assistant 2:05 PM".

In forced colors a bubble has a `CanvasText` edge, except inside a box (see Behavior).

## Styling hooks

- Root: `data-slot="message"`, `data-align`, `data-variant`, `data-streaming` while streaming, `data-framed` while it sits inside a box, and `data-entering` while it fades in, in a `MessageScroller` with `motion`. It is a flex column.
- Header: `data-slot="message-header"`. Author: `data-slot="message-author"`, in `--palta-color-content-secondary`. Time: `data-slot="message-time"`, in `--palta-color-content-tertiary` with tabular figures. Both at the caption size.
- Body: `data-slot="message-body"`. As a bubble it has `--palta-color-surface-card`, an inset top edge and a subtle ring, and `--palta-radius-md`.
- Streaming mark: `data-slot="message-streaming"`, `aria-hidden`.
- Actions: `data-slot="message-actions"`, `data-reveal`.
- `--palta-message-bubble-max`: the bubble's maximum width, inherited from the root or any element around it.
