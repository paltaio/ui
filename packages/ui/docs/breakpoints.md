# Breakpoints

The viewport widths at which a page changes layout, as tokens, and `Breakpoint`, which tells script whether the viewport is narrower than one of them.

```js
import { Breakpoint } from '@paltaio/ui';
```

```svelte
<script>
	import { Breakpoint, Button, Resizable } from '@paltaio/ui';

	const narrow = new Breakpoint('panel');
	let sheetOpen = $state(false);
</script>

<Resizable.Group>
	<Resizable.Panel minSize={240} unit="px">
		<main>
			{#if narrow.below}
				<Button onclick={() => (sheetOpen = true)}>Details</Button>
			{/if}
			...
		</main>
	</Resizable.Panel>
	<Resizable.Handle class="details-handle" aria-label="Resize details" />
	<Resizable.Panel
		class="details"
		defaultSize={288}
		unit="px"
		sheet={narrow.below}
		bind:sheetOpen
		label="Details"
	>
		...
	</Resizable.Panel>
</Resizable.Group>

<style>
	@media not all and (min-width: 960px) {
		:global(:is(.details, .details-handle)) {
			display: none;
		}
	}
</style>
```

## Tokens

| Token     | Value | Below it                                         |
| --------- | ----- | ------------------------------------------------ |
| `compact` | 600px | the page is one column and its panels are sheets |
| `sidebar` | 768px | a `Sidebar` opens as a sheet over the page       |
| `panel`   | 960px | a panel beside the page opens as a sheet         |

`@paltaio/ui-tokens/breakpoints` exports them as CSS lengths. Media queries cannot read custom properties, so CSS writes the value itself.

## Width and pointer

Width decides the layout and the pointer decides the input; check them apart. Use `Breakpoint` or a width media query for the layout, and `(pointer: coarse)` or `(hover: none)` for touch targets and hover.

## Breakpoint

```ts
type BreakpointWidth = BreakpointName | `${number}${'px' | 'rem' | 'em'}`;

new Breakpoint(width: BreakpointWidth | (() => BreakpointWidth))
```

`width` is a token's name or a CSS length, or a getter that returns one, such as `() => props.width`, which `Breakpoint` follows. `below` is whether the viewport is narrower than it, from the query `not all and (min-width: <width>)`: a viewport exactly at the width is not below it. It updates as the window resizes, and every `Breakpoint` with the same width shares one `MediaQueryList`.

Create it during component initialization, in a component's `<script>`.

## Server rendering

`below` is `false` on the server and until the component that created it has mounted, so the first render is the wide layout everywhere and hydration matches it. On a narrow screen, hide what the wide layout shows with a media query at the same width, as above, so the first paint is right; after mount the script moves it, into a sheet for example, and nothing on screen moves.

For a component's own layout, use a container query on its box.
