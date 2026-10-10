# Popover

`Popover` opens a panel next to a button for content that is not a menu or a list of options, such as filters over a list, the details of a row, or a small form. It is a non-modal dialog: the rest of the page stays usable, and focus leaving the panel closes it. Its parts are `Popover.Root`, `Popover.Trigger`, `Popover.Content`, `Popover.Title`, `Popover.Description`, and `Popover.Close`.

```js
import { Button, Field, Input, Popover, Select } from '@palta/ui';
import { iconFilter, iconRename, iconStatusInfo } from '@palta/ui/icons';
```

## Examples

A filter panel. `Popover.Trigger` is a `Button` and takes its props. The panel is as wide as its content, so a form inside it gets a width:

```svelte
<script>
	let open = $state(false);
	let region = $state('any');

	function apply(event) {
		event.preventDefault();
		// Apply the filters, then close the panel.
		open = false;
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger size="sm" icon={iconFilter}>Filters</Popover.Trigger>
	<Popover.Content style="inline-size: 18rem">
		<Popover.Title>Filter hosts</Popover.Title>
		<form onsubmit={apply}>
			<Field label="Running">
				{#snippet child({ props })}
					<input {...props} type="checkbox" class="palta-checkbox" name="status" value="running" />
				{/snippet}
			</Field>
			<Field label="Region">
				{#snippet child({ props })}
					<Select.Root bind:value={region} name="region">
						<Select.Trigger {...props} />
						<Select.Content>
							<Select.Item value="any">Any region</Select.Item>
							<Select.Item value="eu-west">eu-west</Select.Item>
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
			<div class="actions">
				<Button type="reset">Reset</Button>
				<Button type="submit" variant="primary">Apply</Button>
			</div>
		</form>
	</Popover.Content>
</Popover.Root>
```

A detail card from an icon button in a row. With nothing focusable inside, the panel itself takes focus:

```svelte
<Popover.Root>
	<Popover.Trigger
		size="sm"
		variant="ghost"
		icon={iconStatusInfo}
		aria-label="Details of run 4812"
	/>
	<Popover.Content align="end">
		<Popover.Title>Run 4812</Popover.Title>
		<Popover.Description>Nightly backup, started today at 02:00:14.</Popover.Description>
		<dl>
			<dt>Duration</dt>
			<dd>6 m 12 s</dd>
			<dt>Cost</dt>
			<dd>$0.42</dd>
		</dl>
	</Popover.Content>
</Popover.Root>
```

An inline rename form. Without a `Popover.Title`, name the panel with `aria-label`. `autofocus` puts focus on the field when the panel opens:

```svelte
<Popover.Root bind:open>
	<Popover.Trigger size="sm" variant="ghost" icon={iconRename} aria-label="Rename web-01" />
	<Popover.Content aria-label="Rename web-01" style="inline-size: 16rem">
		<form onsubmit={save}>
			<Field label="Name">
				{#snippet child({ props })}
					<Input {...props} name="name" bind:value={name} autocomplete="off" autofocus />
				{/snippet}
			</Field>
			<div class="actions">
				<Popover.Close>Cancel</Popover.Close>
				<Button type="submit" variant="primary">Save</Button>
			</div>
		</form>
	</Popover.Content>
</Popover.Root>
```

Your own trigger element, from the `child` snippet:

```svelte
<Popover.Trigger>
	{#snippet child({ props })}
		<button {...props} class="chip">2 filters</button>
	{/snippet}
</Popover.Trigger>
```

## Popover.Root

Renders no element.

| Prop           | Type                      | Default | Notes                                                                                            |
| -------------- | ------------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| `open`         | `boolean`                 | `false` | Bindable                                                                                         |
| `onOpenChange` | `(open: boolean) => void` |         | Called when the trigger, `Popover.Close`, Escape, or a press or focus outside opens or closes it |

`onOpenChange` is not called when `open` changes from your code.

## Popover.Trigger

| Prop       | Type                                         | Default  | Notes                                                                                   |
| ---------- | -------------------------------------------- | -------- | --------------------------------------------------------------------------------------- |
| `variant`  | `'primary' \| 'soft' \| 'ghost' \| 'danger'` | `'soft'` | As on `Button`                                                                          |
| `size`     | `'sm' \| 'md'`                               | `'md'`   | As on `Button`                                                                          |
| `icon`     | `IconData`                                   |          | Shown before the label. Without children the button is square and needs an `aria-label` |
| `disabled` | `boolean`                                    | `false`  | A disabled trigger opens nothing                                                        |
| `loading`  | `boolean`                                    | `false`  | Shows a spinner; a loading trigger opens nothing                                        |
| `child`    | `Snippet<[{ props }]>`                       |          | Renders your own element; spread `props` onto it. Other attributes go unused            |
| `ref`      | `HTMLElement`                                |          | Bindable. The trigger element, with or without `child`                                  |

Renders a `Button` that opens and closes the popover. Other attributes go to the button. A click handler on it that calls `event.preventDefault()` keeps the popover as it is.

`props` holds `aria-haspopup`, `aria-expanded`, `aria-controls`, `data-state`, and an attachment that adds the click listener. Spread it onto a `<button>`, or a component that renders one, so Enter and Space work.

## Popover.Content

| Prop         | Type                                     | Default    | Notes                                                   |
| ------------ | ---------------------------------------- | ---------- | ------------------------------------------------------- |
| `side`       | `'top' \| 'right' \| 'bottom' \| 'left'` | `'bottom'` | Flips to the opposite side when there is no room        |
| `align`      | `'start' \| 'center' \| 'end'`           | `'start'`  | Alignment along the side                                |
| `sideOffset` | `number`                                 | `4`        | Distance from the trigger in pixels                     |
| `duration`   | `number`                                 |            | Milliseconds of the open and close animations           |
| `easing`     | `string`                                 |            | CSS easing function of the open and close animations    |
| `to`         | `HTMLElement \| string`                  |            | Element, or selector, the content renders at the end of |
| `ref`        | `HTMLDivElement`                         |            | Bindable                                                |

Renders a `<div role="dialog">` while the popover is open or closing, and nothing while it is closed, so state inside it, such as a typed value, resets on each open. Without `to`, the content renders at the end of the open `Dialog.Content` it is in, so it shows above the dialog's backdrop, or else at the end of `document.body`. Content rendered into `document.body` takes the theme, font, and direction of the page; set `to` to an element inside a `data-theme` or `dir` subtree to keep that subtree's. `start` and `end` follow the direction set on `Config`. Attributes it does not name, such as `aria-label`, `class`, and `style`, go to the `<div>`.

The content stays 8px inside the viewport: it flips to the opposite side when its own side has no room, shifts along its side, and scrolls inside when it is taller than the room it has. It is as wide as its content, at most 336px, and never wider than the room it has; a `max-inline-size` set through `class` or `style` replaces both limits, and an `inline-size` sets a width up to them.

The content is a flex column with `--palta-space-3` between its children. Fields, forms, and other blocks fill its width; a `Button` placed straight in it keeps the width of its label.

`duration` and `easing` are the only per-popover timing settings. Without them the popover opens over `--palta-duration-menu` with `--palta-ease-enter` and closes over `--palta-duration-fast` with `--palta-ease-standard`. Set, each applies to opening and closing. Opening fades the content in and grows it a little out of the trigger's side; closing reverses it, faster, and the closing content takes no presses. Under reduced motion both are instant, also with `duration` set.

## Popover.Title and Popover.Description

`Popover.Title` renders an `<h2>` that names the content. `Popover.Description` renders a `<p>` that describes it, in the secondary color at the small text size. Both are optional; without a title, pass an `aria-label` to `Popover.Content`.

## Popover.Close

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The button element, with or without `child`                        |

Renders a `Button` that closes the popover and returns focus to the trigger. It takes the same `Button` props as `Popover.Trigger`. A click handler on it that calls `event.preventDefault()` keeps the popover open.

## Keyboard and focus

| Key or action                    | Result                                                                                        |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| Enter, Space on the trigger      | Opens or closes the popover                                                                   |
| Opening                          | Focus moves to the element with `autofocus`, else the first one Tab reaches, else the content |
| Escape                           | Closes the popover and returns focus to the trigger                                           |
| `Popover.Close`, the trigger     | Closes the popover and returns focus to the trigger                                           |
| Tab past the last element        | Closes the popover and moves focus on from the trigger                                        |
| Shift+Tab past the first element | Moves focus to the trigger and leaves the popover open                                        |
| Focus moved outside from script  | Closes the popover; focus stays where it went                                                 |
| A press outside                  | Closes the popover; focus goes where the press puts it                                        |

Setting `open` to `false` from your code also returns focus to the trigger when it was inside the content.

## Nesting

A `Select`, `DropdownMenu`, `Tooltip`, or another `Popover` opened from inside the content counts as part of it: pressing or focusing inside them leaves the popover open, and Escape closes the innermost one first. Inside a `Dialog`, Escape and a press on the backdrop close only the popover.

## Accessibility

The content has `role="dialog"`, with `aria-labelledby` pointing at `Popover.Title` and `aria-describedby` at `Popover.Description` when they are present. The trigger has `aria-haspopup="dialog"` and `aria-expanded`, and `aria-controls` points at the content while it is in the DOM. An icon-only trigger needs an `aria-label`.

## Styling hooks

- Content: `data-slot="popover-content"`, `data-state` (`open` or `closed`), and `data-side` and `data-align` with the placement after flipping. It is on `--palta-color-surface-overlay` with `--palta-shadow-popover` and `--palta-radius-lg`, has `--palta-space-4` of padding, and stacks at `--palta-layer-popover`.
- Title, description, close button, and the default trigger: `data-slot="popover-title"`, `"popover-description"`, `"popover-close"`, and `"popover-trigger"`. The trigger also has `data-state`. A description right after the title sits closer to it.
