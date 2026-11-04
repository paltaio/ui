# Card

`Card` is a raised surface on the canvas that groups related content: a block of settings rows, a form with its save button, a list of rows, a summary of one thing. Its parts are optional: a header with a title, a description and actions, sections, settings rows, and a footer. A card is never a link or a button itself, and never sits in another card or on a dialog or popover.

```js
import {
	Button,
	Card,
	Field,
	Input,
	ListRow,
	ListRowList,
	PageHeader,
	RadioGroup,
	Select,
	Switch
} from '@palta/ui';
```

## Examples

A settings page puts each group's heading and note outside its card, and the settings in a `none` section of `Card.Row`s. The page header and the groups share one column, and `--palta-page-header-inset` puts the page title on the rows' text edge:

```svelte
<div class="settings">
	<PageHeader title="Settings" description="Defaults for new sessions on this hub." />
	<div class="group">
		<h2>Sessions</h2>
		<Card.Root>
			<Card.Section padding="none">
				<Card.Row title="Default model" description="Used when a kit does not name one.">
					{#snippet control({ props })}
						<Select.Root items={models} bind:value={model}>
							<Select.Trigger {...props} size="sm" />
							<Select.Content>...</Select.Content>
						</Select.Root>
					{/snippet}
				</Card.Row>
				<Card.Row
					title="Ask before running shell commands"
					description="Each command waits until you allow or deny it."
				>
					{#snippet control({ props })}<Switch {...props} bind:checked={ask} />{/snippet}
				</Card.Row>
				<Card.Row title="Approvals" description="When a session stops to ask you first.">
					{#snippet group({ props })}
						<RadioGroup.Root {...props} bind:value={approvals}>...</RadioGroup.Root>
					{/snippet}
				</Card.Row>
			</Card.Section>
		</Card.Root>
		<p class="note">A kit can override these for its own sessions.</p>
	</div>
	<div class="group">
		<h2>Account</h2>
		<Card.Root>
			<Card.Section padding="none">
				<Card.Row title="Devices" href="/settings/devices" value="4 signed in" />
				<Card.Row
					title="Sign out of every device"
					description="Every browser and phone signed in as you."
				>
					{#snippet action({ props })}
						<Button {...props} size="sm" aria-label="Sign out of every device" onclick={signOutAll}>
							Sign out
						</Button>
					{/snippet}
				</Card.Row>
			</Card.Section>
		</Card.Root>
	</div>
</div>

<style>
	.settings {
		--palta-page-header-inset: var(--palta-space-4);

		display: flex;
		flex-direction: column;
		gap: var(--palta-space-6);
		max-inline-size: 40rem;
		margin-inline: auto;
	}

	.group {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-2);
	}

	.group > h2,
	.note {
		margin: 0;
		padding-inline: var(--palta-space-4);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.group > h2 {
		color: var(--palta-color-content-primary);
		font-weight: var(--palta-weight-strong);
	}

	.note {
		color: var(--palta-color-content-tertiary);
	}
</style>
```

A form wraps the whole card, so Enter in a field submits it. A note at the start of the footer takes `margin-inline-end: auto`:

```svelte
<form onsubmit={save}>
	<Card.Root>
		<Card.Header>
			<Card.Title level={3}>Display name</Card.Title>
			<Card.Description>Shown on sessions you start.</Card.Description>
		</Card.Header>
		<Card.Section>
			<Field label="Name">
				{#snippet child({ props })}<Input {...props} bind:value={name} />{/snippet}
			</Field>
		</Card.Section>
		<Card.Footer>
			<span style:margin-inline-end="auto">Up to 32 characters.</span>
			<Button type="submit" variant="primary" size="sm">Save</Button>
		</Card.Footer>
	</Card.Root>
</form>
```

Rows that navigate go in a `list` section, as a `ListRowList`:

```svelte
<Card.Root>
	<Card.Section padding="list">
		<ListRowList label="Daemons">
			{#each daemons as daemon (daemon.id)}
				<ListRow href={daemon.href} title={daemon.name} description={daemon.os} />
			{/each}
		</ListRowList>
	</Card.Section>
</Card.Root>
```

A header action names the card it acts on:

```svelte
<Card.Header>
	<Card.Title level={3}>Unpair runner-eu-west</Card.Title>
	<Card.Description>Its sessions stop and leave this hub.</Card.Description>
	{#snippet actions()}
		<Button size="sm" variant="danger" aria-label="Unpair runner-eu-west" onclick={unpair}>
			Unpair
		</Button>
	{/snippet}
</Card.Header>
```

A `ScrollArea` that fills a `none` section to the card's corners sets `border-radius: var(--palta-radius-lg)` on those corners, so its focus ring follows the card's corner.

## Card.Root

| Prop    | Type             | Default | Notes                                |
| ------- | ---------------- | ------- | ------------------------------------ |
| `class` | `ClassValue`     |         | Goes to the root, after `palta-card` |
| `ref`   | `HTMLDivElement` |         | Bindable                             |

Renders a `<div>` with no role. Attributes it does not name go to the `<div>`. Put `Card.Header`, `Card.Section` and `Card.Footer` directly in it. The card fills its column and takes its width from it, never from its content: in a box that shrinks to fit, such as an `inline-flex` row or an `auto` grid column, give it a width.

The card has no padding of its own; its parts carry a 16px inset. It sits on `--palta-color-surface-panel` with `--palta-radius-lg` corners and the `--palta-shadow-card-drop` shadow. Its edge, `--palta-shadow-card`, is drawn inside the box over its content, so a full-bleed child such as a sticky header or a hovered row does not cover it. Content inside the card is clipped to its corners with `overflow: clip`, so sticky content sticks to the page's scroller. The edge paints over content up to `z-index: 1`; content inside the card above that, such as a positioned overlay, paints over the edge. To keep it under the edge, give its wrapper `isolation: isolate`.

A `Table` inside the card is plain unless it sets `variant`; a plain table's sticky header fills with `--palta-color-surface-panel`.

## Card.Header

| Prop      | Type             | Default | Notes                                                       |
| --------- | ---------------- | ------- | ----------------------------------------------------------- |
| `actions` | `Snippet`        |         | Small buttons or a `DropdownMenu` trigger at the inline end |
| `ref`     | `HTMLDivElement` |         | Bindable                                                    |

Renders a `<div>` holding the children, a `Card.Title` and a `Card.Description`, in a column, and the actions after it. The actions are centered on the title's first line. When the column, at least 16rem, and the actions do not fit on one line, the actions go under the text. A long title wraps and never pushes the actions out of the card. A section right after the header has no rule and, with `md` padding, no top padding.

## Card.Title and Card.Description

| Prop    | Type                    | Default | Notes                       |
| ------- | ----------------------- | ------- | --------------------------- |
| `level` | `2 \| 3 \| 4 \| 5 \| 6` |         | Required. `Card.Title` only |
| `ref`   | `HTMLElement`           |         | Bindable                    |

`Card.Title` renders an `<h2>` to `<h6>` and `Card.Description` a `<p>`. Choose `level` from the page outline: under a page's `h1` and a group's `h2`, a card title is `3`. The title is `--palta-text-heading` in the display font; the description is `--palta-text-small` in `--palta-color-content-secondary`, at most 72ch wide.

## Card.Section

| Prop      | Type                       | Default | Notes                             |
| --------- | -------------------------- | ------- | --------------------------------- |
| `padding` | `'md' \| 'list' \| 'none'` | `'md'`  | The inset, also in `data-padding` |
| `ref`     | `HTMLDivElement`           |         | Bindable                          |

Renders a `<div>`. `md` is 16px on every side, for text and fields. `list` is 4px, for a `ListRowList`, whose 6px row corners then nest in the card's 10px corner. `none` has no padding, for `Card.Row`s, a `CodeBlock`, or anything that fills the card's width. A section after another section starts with a 1px `--palta-color-border-subtle` rule across the card.

## Card.Row

| Prop          | Type                                        | Default | Notes                                                                   |
| ------------- | ------------------------------------------- | ------- | ----------------------------------------------------------------------- |
| `title`       | `string`                                    |         | Required                                                                |
| `description` | `string`                                    |         | Under the title; describes the control, or is part of a link row's name |
| `href`        | `string`                                    |         | Makes the row a link                                                    |
| `value`       | `string`                                    |         | With `href` only. The current value, before the chevron                 |
| `control`     | `Snippet<[{ props: CardRowControlProps }]>` |         | A `Switch`, `Select.Trigger` or `Checkbox`; spread `props` on it        |
| `group`       | `Snippet<[{ props: CardRowGroupProps }]>`   |         | A `RadioGroup.Root` or a `ToggleGroup`; spread `props` on it            |
| `action`      | `Snippet<[{ props: CardRowActionProps }]>`  |         | A `Button`; spread `props` on it                                        |
| `tall`        | `boolean`                                   | `false` | Puts the end of the row on the title's line instead of the row's middle |
| `disabled`    | `boolean`                                   | `false` | Dims the text; see below                                                |
| `ref`         | `HTMLElement`                               |         | Bindable                                                                |

One setting, in a `none` section. Give it exactly one of `href`, `control`, `group` and `action`. Attributes it does not name go to the row.

- With `href` the row is an `<a>` showing the title, the description, the value and a chevron. Its name is its text in reading order: the title, the description, then the value. The value ends in an ellipsis at 16rem or half the card's width, whichever is less; the full value stays in the name. The value has `dir="auto"`, so it takes its direction from its own text: a host name on a right-to-left page reads left to right and ends in an ellipsis on the right.
- With `control` the title is a `<label>` for the control, so a click on it toggles a Switch or opens a Select. `props` holds `id`, `aria-labelledby` and `aria-describedby`.
- With `group` the title names the group through `aria-labelledby`, and the description describes it. `props` holds `aria-labelledby` and `aria-describedby`.
- With `action` the title is plain text: a click on it does not press the button. The button keeps its own name, so name what it does in full, such as `aria-label="Sign out of every device"` on a button reading "Sign out". `props` holds `aria-describedby`.

`disabled` gives the title, the description, a link row's value and its chevron `--palta-color-content-disabled`. A disabled link row loses its `href`, gets `role="link"` and `aria-disabled="true"`, leaves the tab order, and does not fill on hover. On the other kinds, disable the control too:

```svelte
<Card.Row title="Send usage data" disabled>
	{#snippet control({ props })}<Switch {...props} bind:checked={telemetry} disabled />{/snippet}
</Card.Row>
```

A row is at least 48px tall, with 10px padding above and below and 16px at each inline edge. The title is `--palta-text-body` in `--palta-color-content-primary` at `--palta-weight-regular`; the description is `--palta-text-small` in `--palta-color-content-tertiary`, at most 60ch wide, 2px under it. Both wrap; only a link row's value is cut off. The control, group, action or value sits 16px after the text, centered on the row. A soft `sm` `Select.Trigger` there is as wide as its value, at least 7rem. A `RadioGroup` that is not segmented goes under the text on its inline start, 12px under the description. In a card narrower than 26rem, a Select and every group go under the text the same way, with `tall` or without, and a Select fills the row. Use controls at the Button family's `sm` height: the `sm` Select, the Switch, an `sm` Button.

Every row after the first in its section has a 1px `--palta-color-border-rule` line at its top, 16px in from both ends. A link row reaches the card's edges, and the first and last rows of the card take its corners. A link row fills with `--palta-color-state-hover` on hover, on devices with hover, and draws a 1px `--palta-color-focus` ring inside its box on keyboard focus; the lines on both sides of it hide. The chevron mirrors under `dir="rtl"`.

## Card.Footer

Renders a `<div>` under a 1px `--palta-color-border-subtle` rule, with its children in a row at the inline end that wraps, 8px apart and centered on each other. It is 12px above and below and 16px at the inline edges, so with `sm` buttons it is 52px tall. Text in it is `--palta-text-small` in `--palta-color-content-tertiary`. Takes `ref`.

## Accessibility

A card is a visual group: it is not a landmark and has no role, and it never takes focus. Its title is a heading, so the page outline carries the structure; the headings of groups outside the cards are headings too. Each control, group, action and link row is its own Tab stop, in DOM order.

Every control in a `Card.Row` is named by the visible title and described by the description; a link row is named by all of its visible text. Header actions and action-row buttons name the card or the action in full, such as "Edit display name", not "Edit".

In forced colors the fill becomes `Canvas` and the shadows drop out, so the edge is drawn as a 1px `CanvasText` border. A focused link row's ring there sits inside that border, with a 1px gap between them. The hover fill does not show.

## Styling hooks

- `data-slot` on each part: `card`, `card-header`, `card-header-text`, `card-header-actions`, `card-title`, `card-description`, `card-section` (with `data-padding`), `card-footer`, and on rows `card-row`, `card-row-text`, `card-row-title`, `card-row-description`, `card-row-control`, `card-row-value`, `card-row-chevron`.
- Row: `data-kind` (`link`, `control`, `group` or `action`), `data-tall`, `data-disabled`.
- The root is a size container named `palta-card`, for queries on the card's width.
