# ScrollArea

`ScrollArea` is a scroll container with thin, rounded scrollbars drawn over its edge, for sidebars, message columns, and panels. Scrolling is the browser's own; the scrollbars show while the pointer is over the area or it scrolls.

```js
import { ScrollArea } from '@paltaio/ui';
```

## Examples

Give the area a height, or a `max-block-size`, and put the content inside:

```svelte
<ScrollArea style="block-size: 320px" label="Recent events">
	<ol>
		{#each events as event (event.id)}
			<li>{event.text}</li>
		{/each}
	</ol>
</ScrollArea>
```

A wide table scrolls sideways:

```svelte
<ScrollArea orientation="horizontal" label="Servers">
	<table>...</table>
</ScrollArea>
```

Bind `viewportRef` to read or set the scroll position, for example to keep a message column at its latest message:

```svelte
<script>
	let viewport = $state(null);

	function showLatest() {
		viewport?.scrollTo({ top: viewport.scrollHeight });
	}
</script>

<ScrollArea bind:viewportRef={viewport} style="block-size: 100%">...</ScrollArea>
```

Set `fade` to fade the content at each edge that has more content beyond it:

```svelte
<ScrollArea fade style="block-size: 320px" label="Recent events">...</ScrollArea>
```

### Scroll styles on the viewport

`class` styles the root. `viewportClass` styles the viewport, the element that scrolls, so scroll snapping, `scroll-padding`, `overscroll-behavior`, and `scroll-behavior` go there. The viewport renders inside `ScrollArea`, so a scoped style in the app's component reaches it through `:global`.

A row of cards that snaps to the start of each card:

```svelte
<ScrollArea orientation="horizontal" viewportClass="snap-row" label="Snapshots">
	<ul class="cards">
		{#each snapshots as snapshot (snapshot.id)}
			<li>{snapshot.name}</li>
		{/each}
	</ul>
</ScrollArea>

<style>
	:global(.snap-row) {
		scroll-snap-type: x mandatory;
		scroll-padding-inline: 12px;
	}

	.cards {
		display: flex;
		gap: 12px;
		padding: 12px;
	}

	.cards li {
		flex: none;
		scroll-snap-align: start;
	}
</style>
```

`scroll-padding-inline` matches the padding of the list, so the first card snaps where it starts.

A panel whose scrolling stops at its ends instead of moving the page behind it:

```css
.contained {
	overscroll-behavior: contain;
}
```

Smooth scrolling for `scrollTo` and `scrollIntoView`:

```css
.smooth {
	scroll-behavior: smooth;
}
```

Leave `overflow` and the scrollbar properties of the viewport to the component.

### Reveal the scrollbar near its edge

With `reveal`, a mouse within `--palta-scroll-area-reveal` of the scrollbar's edge shows the scrollbar, as a mouse on the scrollbar does. The content keeps that strip clear, so a click near the edge reaches the content, and a click in the strip is the scrollbar's:

```svelte
<ScrollArea reveal type="scroll" style="block-size: 320px" label="Recent events">...</ScrollArea>
```

On a touch-only screen there is no strip, and the scrollbar shows on scroll as without `reveal`.

## Props

| Prop              | Type                                   | Default      | Notes                                                                                     |
| ----------------- | -------------------------------------- | ------------ | ----------------------------------------------------------------------------------------- |
| `orientation`     | `'vertical' \| 'horizontal' \| 'both'` | `'vertical'` | The axes that scroll. The other axis clips                                                |
| `type`            | `'hover' \| 'scroll' \| 'auto'`        | `'hover'`    | When the scrollbars show, see below                                                       |
| `scrollHideDelay` | `number`                               | `600`        | Milliseconds the scrollbars stay after the pointer leaves or scrolling stops              |
| `label`           | `string`                               |              | Names the viewport, which then is a `region` landmark                                     |
| `fade`            | `boolean`                              | `false`      | Fades the content at each edge that has more content beyond it                            |
| `reveal`          | `boolean`                              | `false`      | With a mouse, shows a scrollbar near its edge, see above                                  |
| `focusable`       | `boolean`                              | `true`       | Puts the viewport in the tab order while its content overflows                            |
| `focusScroll`     | `boolean`                              | `true`       | Scrolls a control that takes keyboard focus fully into view, with room for its focus ring |
| `viewportClass`   | `ClassValue`                           |              | Class of the viewport, for scroll snapping and other scroll styles                        |
| `ref`             | `HTMLDivElement`                       |              | Bindable. The root element                                                                |
| `viewportRef`     | `HTMLDivElement`                       |              | Bindable. The element that scrolls                                                        |

Attributes the component does not name, such as `style` and `id`, go to the root element.

## Behavior

- The viewport is a native scroll container with its scrollbars hidden. Wheel, trackpad, touch with momentum, keyboard, scroll anchoring, `scrollIntoView`, and `scrollTo` work as on any element that scrolls; the component sets the scroll position only to bring a control that takes keyboard focus into view (`focusScroll`).
- A page or other scroller around the area takes no scroll anchor inside it while the area scrolls vertically: always with `vertical`, and with `both` while the content overflows vertically. Content inside that grows or shrinks then leaves the page where it is. The viewport still anchors its own content. A `both` area whose rows all show, such as a table with no height limit, stays a place the page can anchor.
- The scrollbars lie over the content at the end edge and the bottom edge, so they take no space and the content never shifts when they appear. In right-to-left text the vertical scrollbar is on the left and the horizontal thumb starts at the right. The direction comes from the `dir` attribute on the area or its nearest ancestor that has one, not from `Config` or the CSS `direction` property.
- `type` sets when they show:
  - `hover`: while a mouse or pen pointer is over the area, and while it scrolls, so touch and keyboard scrolling show them too.
  - `scroll`: while it scrolls, and while a mouse or pen is on a scrollbar.
  - `auto`: always, when the content overflows.
- A scrollbar shows only on an axis where the content overflows. Once the pointer leaves or scrolling stops, it stays for `scrollHideDelay` milliseconds, then fades out. Once faded out it lets clicks through to the content under it.
- The thumb length is the visible share of the content, at least 24px, and it updates when the viewport or the content resizes. The thumb moves in an animation frame after each scroll, so it always shows the offset of the frame it is painted in. Dragging the thumb scrolls; pressing the track moves the thumb under the pointer and keeps dragging. The wheel over a scrollbar scrolls the viewport.
- Over the horizontal scrollbar, a mouse wheel that turns only vertically scrolls the viewport sideways: turned down, toward the end, which is to the left in right-to-left text. At the limit in that direction, the wheel scrolls the page. Over the content, the wheel scrolls as the browser does.
- Scrolling past either end moves the page, as on any element that scrolls. Set `overscroll-behavior: contain` through `viewportClass` to stop it there.
- With scroll snapping on the viewport, the wheel over a scrollbar moves to a snap position. Dragging the thumb turns snapping off until the pointer is released, so the content follows the pointer, then settles on the nearest snap position.
- With `fade`, the content fades over 24px at each edge that has more content beyond it: top and bottom with `vertical`, start and end with `horizontal`, all four with `both`. An edge at its limit does not fade, so content that fits does not fade at all. Where the browser has scroll-driven animations, each fade is as deep as the content beyond its edge, up to 24px, so an overflow of a few pixels barely fades, and it follows the content with no transition of its own; elsewhere it is 24px whenever any content lies beyond. Start and end follow the direction, so in right-to-left text the start fade is on the right. The fade is a mask on the viewport; the scrollbars and the focus ring sit outside it.
- With `reveal`, a mouse or pen within `--palta-scroll-area-reveal` of a scrollbar's outer edge, 24px by default, hovers that scrollbar: it shows, and the wheel there scrolls the viewport. The content wrapper keeps the same width clear at that edge as `padding-inline-end`, or `padding-block-end` for the horizontal scrollbar, so the strip covers nothing. A text selection dragged into it extends to the line end, as into any padding. In right-to-left text the vertical strip is on the left, with the scrollbar. On a device with no hover-capable fine pointer there is no strip and no padding. With `type="hover"` or `type="auto"`, the strip shows the scrollbar no sooner than the type does, except under `data-following`; the padding is still added, and a press in the strip goes to the scrollbar.
- The root is a flex column that may shrink to zero, so a `max-block-size` on it bounds the viewport, and it shrinks inside a flex or grid parent.
- With `horizontal` or `both`, the root takes its width from its container and never widens it, so a wide table scrolls instead of stretching the page. In a container that sizes to its content, such as an inline-block or a flex row item without a width, give the root an `inline-size`.

## Accessibility

While its content overflows on an axis it scrolls, the viewport has `tabindex="0"`, so keyboard users can reach it and scroll it with the arrow keys, Page Up, Page Down, Home, End, and Space. It shows the focus outline inside its edge. Content that fits leaves it at `tabindex="-1"`, out of the tab order, and it joins the order once the content grows past it. With `focusable={false}` it stays at `tabindex="-1"` even while it overflows; use it when the controls inside scroll the viewport to themselves as they take focus, as the tabs of a `Tabs.List` do. A control inside that takes keyboard focus while the viewport shows it in part scrolls fully into view, with room for its focus ring and, along an axis with `fade`, for the fade (a `scroll-margin` of the ring's width and offset plus the fade's width; a `scroll-padding` on the viewport adds to it). When the control is inside an element with `data-focus-scroll`, such as a `Field`, that element's last and first children come into view first, with the same room, then the control, so a group that fits the viewport shows whole and the control always shows. A pointer press does not scroll it. Focus a script moves after a key press also scrolls, `preventScroll` included. With `focusScroll={false}` the area leaves that to its content, as a `Tabs.List` does with its glide. With `label` it is a `region` named by the label; set one when the area holds a distinct part of the page, such as a message list.

The scrollbars are empty elements with no role, so assistive technology skips them, as it skips native scrollbars. In forced colors mode the thumb takes the system text color. The thumb is `--palta-color-handle`, at least 3.4:1 against every theme surface.

## Styling hooks

- Root: `data-slot="scroll-area"` (a `data-slot` passed to `ScrollArea` replaces it), `data-orientation`, `data-fade` when `fade` is set, `data-reveal` when `reveal` is set, `data-dragging` while a thumb drags.
- Root: set `data-following` on it to keep the vertical scrollbar hidden while the content scrolls on its own, as a transcript does while it follows a reply. The scrollbar then shows only while a mouse is on it or in its reveal strip, while its thumb drags, and while the viewport has a keyboard focus ring. When the attribute appears, a shown scrollbar stays for `scrollHideDelay`, then fades out. `ScrollArea` never sets it itself.
- Root: `data-overflow-x-start`, `data-overflow-x-end`, `data-overflow-y-start`, and `data-overflow-y-end`, each present while that edge has more content beyond it. `x-start` is the inline start, the right edge in right-to-left text. They are set without `fade` too, for an app's own edge styles, such as a shadow.
- Viewport: `data-slot="scroll-area-viewport"`. Content wrapper: `data-slot="scroll-area-content"`.
- Scrollbar: `data-slot="scroll-area-scrollbar"`, `data-orientation` (`vertical` or `horizontal`), `data-state` (`visible` or `hidden`), `data-hovered` while a mouse or pen is on it or in its reveal strip. A `hidden` scrollbar stays on screen for `scrollHideDelay`, then fades out. Thumb: `data-slot="scroll-area-thumb"`.
- Content: `data-focus-scroll` on an element that groups a control with its label and notes, such as a `Field`, brings its first and last children into view when the control takes keyboard focus; keep each of them smaller than the viewport. `--palta-focus-scroll-end` on that element adds room after its last child, 0 by default; a `Field` that shows no error sets it to one error line and the space above it.
- `--palta-scroll-area-size` on the root sets the scrollbar thickness, 12px by default; the thumb is half of it.
- `--palta-scroll-area-fade` on the root sets the length of the edge fade, `--palta-fade` by default.
- `--palta-scroll-area-reveal` on the root sets the width of the reveal strip, twice `--palta-scroll-area-size` by default.
- The scrollbars fade in and out, and an edge fade eases in and out as the edge reaches its limit. Under reduced motion both change at once.
