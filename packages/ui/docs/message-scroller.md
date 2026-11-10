# MessageScroller

`MessageScroller` is the scroll container of a chat transcript. It opens at the newest message, and while the end is in view it keeps it there as messages arrive and the last one grows word by word. Once the reader scrolls up, the text they are reading stays where it is, also when older messages load above it or a message changes size, and a button brings them back to the end. Its parts are `MessageScroller.Root`, `MessageScroller.Viewport`, and `MessageScroller.Jump`.

```js
import { Button, MessageScroller } from '@paltaio/ui';
```

The app renders the messages. The component owns the scroll container, whether it follows, the reading position, the jump button, and the element that announces the transcript's status.

## Examples

Give the root a height, put the messages in the viewport, oldest first, each with a `data-message` attribute, and the jump button after it:

```svelte
<script>
	let scroller;

	function send(text) {
		messages.push(userMessage(text));
		scroller.scrollToEnd();
	}
</script>

{#key session.id}
	<MessageScroller.Root bind:this={scroller} label="Transcript" style="block-size: 100%">
		<MessageScroller.Viewport>
			<div class="column">
				{#each messages as message (message.id)}
					<Message {message} data-message={message.id} />
				{/each}
			</div>
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
{/key}
```

Streaming needs nothing from the component: add the text to the last message as it arrives, as often as it arrives.

### What the app does

- Mark each part of the transcript that should hold still with `data-message`: a message, or a smaller part of one such as a tool-call row. The marked elements must not nest, and they stack top to bottom. Wrappers around them, such as a centered column, are fine.
- Call `scrollToEnd()` when the user sends a message, or for anything else that should show the latest. A write to `viewportRef` works too, but without the check that keeps following after a write that interrupts a smooth scroll. With `motion`, a row added right after the write, while the reader was away from the end, does not animate; after `scrollToEnd()` it does.
- Put the root in a `{#key}` on the transcript's id, so another session or agent mounts at its end with a fresh state. One root whose messages are swapped for another transcript keeps the old scroll position.
- Set `status` to announce an event, and call `announce(text)` to announce the same text again.
- Don't position elements in a `scroll` listener on the viewport, such as floating-ui's `computePosition` on a fixed element; position them in an animation frame instead. In WebKit that turns scroll anchoring off for the transcript for good: it stops following and holding its place. Reading layout there is fine in every engine. The library's overlays position in a frame.

### Older messages

The `start` snippet renders above the oldest loaded message. `onReachStart` is called when the start comes within one viewport height of view, so the next page loads before the reader gets there. It is called again only after the messages change, so a slow load is not requested twice:

```svelte
<script>
	let scroller;

	async function loadOlder() {
		if (loading || !hasOlder) return;
		loading = true;
		try {
			const page = await fetchOlder();
			messages = [...page, ...messages];
			scroller.announce(`${page.length} older messages loaded`);
		} catch {
			failed = true;
			scroller.announce("Couldn't load older messages");
		} finally {
			loading = false;
		}
	}
</script>

<MessageScroller.Root bind:this={scroller} label="Transcript" onReachStart={loadOlder}>
	<MessageScroller.Viewport>
		{#snippet start()}
			{#if hasOlder}
				{#if failed}<p>Couldn't load older messages</p>{/if}
				<Button size="sm" variant="ghost" {loading} onclick={loadOlder}>
					{failed ? 'Try again' : 'Load older messages'}
				</Button>
			{:else}
				<p>Start of the session</p>
			{/if}
		{/snippet}
		{#each messages as message (message.id)}
			<Message {message} />
		{/each}
	</MessageScroller.Viewport>
	<MessageScroller.Jump />
</MessageScroller.Root>
```

### New messages while away

Bind `atEnd` to show where the reader is, and give the jump button a label that counts what arrived while they were away. The plural rules are the app's:

```svelte
<script>
	let atEnd = $state(true);
	let unseen = $state(0);

	function receive(message) {
		messages = [...messages, message];
		if (!atEnd) unseen++;
	}
</script>

<MessageScroller.Root
	label="Transcript"
	bind:atEnd
	onAtEndChange={(value) => {
		if (value) unseen = 0;
	}}
>
	<MessageScroller.Viewport>...</MessageScroller.Viewport>
	<MessageScroller.Jump label={unseen === 0 ? undefined : `${unseen} new messages`} />
</MessageScroller.Root>
```

### Status announcements

The transcript itself announces nothing, so streamed text is never read out word by word. Set `status` for discrete events, and screen readers read each new text once. `announce(text)` reads text again when it equals the last, such as a second failed load:

- a reply starts, such as "Assistant is replying", and ends, such as "Assistant replied",
- a message from someone else arrives,
- older messages loaded, or a load failed,
- new messages arrived while the reader is away.

Never put streamed text in `status`.

### A composer below

Put the root and the composer in a column of fixed height. As the composer grows, the viewport shrinks, and the end stays in view. With `align="end"` a short transcript sits at the bottom, next to the composer:

```svelte
<div class="session">
	<MessageScroller.Root label="Transcript" align="end" class="transcript">...</MessageScroller.Root>
	<Textarea aria-label="Message" bind:value={draft} />
</div>

<style>
	.session {
		display: flex;
		flex-direction: column;
		block-size: 100dvh;
	}

	.session :global(.transcript) {
		flex: 1 1 0;
	}
</style>
```

### An empty transcript

The messages block fills the viewport while the transcript is shorter than it, and it is a flex column, so an empty state in it centers itself with `margin-block: auto`:

```svelte
<MessageScroller.Viewport>
	{#each messages as message (message.id)}
		<Message {message} />
	{:else}
		<EmptyState title="No messages yet" class="empty">Send a message to start.</EmptyState>
	{/each}
</MessageScroller.Viewport>

<style>
	:global(.empty) {
		margin-block: auto;
	}
</style>
```

### Your own jump button

Render it from the `child` snippet and spread `props` onto it. `props.class` places the button over the viewport and hides it at the end, so keep it when you add a class of your own:

```svelte
<MessageScroller.Jump>
	{#snippet child({ props })}
		<Button {...props} class={[props.class, 'jump']} icon={iconDown}>Latest</Button>
	{/snippet}
</MessageScroller.Jump>
```

### Motion

With `motion`, a `Message`, `ToolCall`, `Reasoning`, `Marker` or `Question` that arrives while the end is in view fades in and settles a few pixels down into place over `--palta-duration-quick`. A `Question` also unfolds its height as it arrives, and when its `status` leaves `pending` its form folds into its record over `--palta-duration-panel`. The end stays in view through all of it. Your own rows, such as an answer's `Prose`, do not animate.

```svelte
{#key session.id}
	<MessageScroller.Root bind:this={scroller} label="Transcript" status={announcement} motion>
		<MessageScroller.Viewport>
			{#each items as item (item.id)}<Item {item} />{/each}
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
{/key}
```

What arrived is told apart from what was already there by when it renders: rows in the first render of the root or of a viewport mounted again inside it, rows added while the reader is away from the end or while the page is hidden, and rows already there when `motion` turns on never animate. A row added right after `scrollToEnd()`, as a send does, animates. A part created together with the message around it fades with that message, not on its own.

The component cannot tell history that loads after mount from new messages. Mount the root with its history, or turn `motion` on once the history has rendered. Older messages loaded while the end is also in view, in a short transcript, fade in; turn `motion` off around that load if it matters.

Under reduced motion nothing fades, moves or unfolds.

### Long transcripts

Hundreds to a few thousand messages scroll without virtualization. `content-visibility: auto` on each message can cut the cost of a first render, at a price: it clips what a message draws outside its box, such as a focus ring or a menu that is not in the top layer, and Safari 18 to 25 does not find skipped text with find in page. The component sets nothing on the messages; it is the app's choice.

## MessageScroller.Root

Renders a `<div>`, which gets the attributes it does not name, and after the children a visually hidden `<div role="status">` holding the last announcement.

| Prop            | Type                       | Default   | Notes                                                                                                   |
| --------------- | -------------------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| `label`         | `string`                   |           | Required. Names the scroll region                                                                       |
| `status`        | `string`                   | `''`      | Text of the status region                                                                               |
| `align`         | `'start' \| 'end'`         | `'start'` | Where a transcript shorter than the viewport sits: at the top or the bottom                             |
| `atEnd`         | `boolean`                  | `true`    | Bindable, written by the component. Whether the end of the transcript is in view. `true` at every mount |
| `onAtEndChange` | `(atEnd: boolean) => void` |           | Called when the component changes `atEnd`                                                               |
| `onReachStart`  | `() => void`               |           | Called when the start comes within one viewport height, see above                                       |
| `motion`        | `boolean`                  | `false`   | Animates parts that arrive at the end and the settle of a question, see Motion                          |
| `ref`           | `HTMLDivElement`           |           | Bindable                                                                                                |

Methods, through `bind:this`:

| Method           | Notes                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------- |
| `announce(text)` | Puts `text` in the status region and announces it, also when it equals the text there       |
| `scrollToEnd()`  | Goes to the end at once and follows from there, as the jump does, and leaves focus in place |

## MessageScroller.Viewport

Renders a vertical `ScrollArea`, named by the root's `label`, with the start region, the messages block, and an empty end marker inside it.

| Prop              | Type             | Default | Notes                                                                                     |
| ----------------- | ---------------- | ------- | ----------------------------------------------------------------------------------------- |
| `start`           | `Snippet`        |         | Renders above the oldest message                                                          |
| `fade`            | `boolean`        | `false` | Fades the content at each edge that has more content beyond it                            |
| `revealScrollbar` | `boolean`        | `true`  | With a mouse, shows the scrollbar near its edge and keeps that strip of the content clear |
| `ref`             | `HTMLDivElement` |         | Bindable. The `ScrollArea` root                                                           |
| `viewportRef`     | `HTMLDivElement` |         | Bindable. The element that scrolls                                                        |

`class` and the attributes it does not name go to the `ScrollArea` root.

## MessageScroller.Jump

Renders a small `<button type="button">` with a down arrow and its label.

| Prop       | Type                    | Default                    | Notes                                                                                                                                        |
| ---------- | ----------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`    | `string`                | the `jumpToLatest` message | The visible text, which is also its name                                                                                                     |
| `behavior` | `'instant' \| 'smooth'` | `'instant'`                | How it goes to the end, see Behavior                                                                                                         |
| `child`    | `Snippet<[{ props }]>`  |                            | Renders your own element; spread `props` onto it. `class` goes into `props`; `label`, `onclick`, and any other props or attributes go unused |
| `ref`      | `HTMLElement`           |                            | Bindable                                                                                                                                     |

`props` holds `type`, `onclick`, `class`, `data-slot`, `data-state`, and an attachment.

## Behavior

- The viewport opens at the end: on mount the component scrolls it to the end once, before the first frame. A server-rendered page shows the top of the transcript until it hydrates, and the first frame after that shows the end. Nothing is hidden meanwhile.
- At the end means the end is at most 1px below the viewport's bottom edge. While there, new messages and a growing last message keep the end in view through CSS scroll anchoring on the end marker; the component writes no scroll position per streamed word, and `ScrollArea` measures its thumb again on each growth. A smaller viewport, such as a growing composer or a virtual keyboard, keeps the end in view too.
- Any scroll away from the end stops following at once, by any means: wheel, touch, keyboard, the scrollbar, a text selection dragged past the top, find in page, `scrollIntoView`, or a focused control coming into view. Returning to the end by any means follows again.
- While away, nothing the transcript does moves the text in view: a reply streaming below, messages added below or above, a message above changing size. A message in view that grows, such as an opened tool call, keeps the message above it in place and pushes what follows down. A smaller viewport keeps the top line in place.
- Scroll anchoring never acts at the very top. There the component keeps the position itself: a transcript shorter than the viewport follows as it grows past it, and older messages loaded while the reader is at the top move nothing in view.
- In Safari 26 and earlier, which have no CSS scroll anchoring, the component keeps the position itself at every offset, with the same results. It keeps whole `data-message` parts in place: growth inside the topmost one in view, above the top edge of the viewport, still moves the text. Mark smaller parts where that matters.
- The start region is never a scroll anchor, so a "Load older messages" button in view goes up with the start as older messages load, and the messages in view stay.
- The jump button shows while the end is out of view and is hidden at the end, so it never shows while a reply streams at the end. A press scrolls to the end at once, even with `scroll-behavior: smooth` on the viewport, during a smooth scroll, and while the reply keeps growing, and moves focus to the viewport. If it hides while it has focus, focus moves to the viewport too.
- With `behavior="smooth"` the jump glides to the end instead, over 400ms with the standard easing, from any distance. Both come from the `duration.jump` and `ease.standard` tokens through `@paltaio/tokens/motion`, so setting `--palta-duration-jump` in CSS does not change the glide. From farther than three screens or 1,800px, whichever is less, it first jumps to that distance above the end. The glide follows a reply that keeps growing, and while it runs Root has `data-gliding`. Scrolling up stops it where the reader is. Under reduced motion it goes at once, as with `'instant'`. In Firefox, scrolling with the mouse wheel or the keyboard while the view glides does not stop it; the glide finishes at the latest message.
- `atEnd` and `data-at-end` update within two frames of reaching or leaving the end. `atEnd` is `true` on the server and at every mount, whatever the bound variable held for an earlier root.
- The scrollbar stays hidden while the view follows, though every chunk scrolls it. With a mouse it shows within 24px of its edge, and while the thumb drags or the viewport has a keyboard focus ring. Away from the end it shows on scroll and while the pointer is over the transcript. Back at the end, it stays for the hide delay, then fades out. With `revealScrollbar={false}` there is no edge strip and no gutter.
- A transcript shorter than the viewport sits at the top, or at the bottom with `align="end"`, and once it outgrows the viewport it is at the end, following.
- Scrollers inside messages, such as wide code blocks and tables, scroll first, as the browser decides.
- In right-to-left text only the scrollbar side changes; the jump button stays centered.
- In Chromium with an animated mouse wheel, a single wheel tick at the end can be lost while the transcript changes every frame; the view stays at the end, and the next tick leaves it.

## Accessibility

The viewport is a `region` named by `label`. While the content overflows it is a tab stop, so arrows, Page Up, Page Down, Space, Shift+Space, Home, and End scroll it. End reaches the end and follows again; Home reaches the start, which calls `onReachStart` unless it already ran for the same messages. An empty or short transcript is not a tab stop.

The transcript is not a live region: it has no `role="log"`, `aria-live`, or `aria-busy`, so screen readers do not read streamed text as it arrives. The status region announces what the app puts in `status`; it is in the server markup, empty or not, so it is registered before its text changes. The messages block has no role. Give the messages their own structure, such as an `article` each with headings and lists. The reading order, the tab order, and the visual order are the DOM order.

The jump button is a real button, named by its visible text, with the icon hidden from assistive technology. It is in the tab order only while it shows, after the viewport, and Enter, Space, or a press activates it. Hidden, it is out of the tab order and the accessibility tree, and presses pass through it. Its hit area is at least 24 by 24 pixels, and 44 pixels tall on a touch screen, at the same visual size.

## Styling hooks

- Root: `data-slot="message-scroller"`, `data-at-end` while the end is in view, `data-gliding` while a smooth jump glides, `data-align`. It is a flex column with `position: relative` that may shrink to zero.
- Viewport: the `ScrollArea` slots, and `data-following` on the `ScrollArea` root while the view follows. Start region: `data-slot="message-scroller-start"`. Messages block: `data-slot="message-scroller-messages"`, a flex column that fills a viewport taller than the transcript; the margins of the messages do not collapse in it, so space them with padding or a `gap`. End marker: `data-slot="message-scroller-end"`, first in the DOM and last on screen, 2px tall over the bottom of the messages, with `pointer-events: none`. Status region: `data-slot="message-scroller-status"`.
- Jump: `data-slot="message-scroller-jump"`, `data-state` (`visible` or `hidden`). It lies over the bottom center of the root and takes no space. It fades and slides in over `--palta-duration-fast` with `--palta-ease-enter`, and out with `--palta-ease-exit`; under reduced motion it shows and hides at once.
- The default jump button has the size of a small `Button`, an opaque `--palta-color-surface-overlay` fill that covers the text under it, and `--palta-shadow-tooltip`.
