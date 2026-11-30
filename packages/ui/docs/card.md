# Card

`Card` groups related content under an optional heading: a block of settings rows, a form with its save button, a list of rows, a summary of one thing. Its parts are optional: a header with a title, a description and actions, sections, settings rows, and a footer. It draws the group in one of two looks. `surface`, the default, is a raised surface on the canvas, for content that stands apart from the page as one object, such as a callout with an action or a summary. `flat` is a heading and space with no surface, for the sections of a page, settings groups among them. A card is never a link or a button itself and never sits in another card, and a surface card never sits on a dialog or popover.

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
} from '@paltaio/ui';
```

## Examples

On surface cards, a settings page puts each group's heading and note outside its card, and the settings in a `none` section of `Card.Row`s. The page header and the groups share one column, and `--palta-page-header-inset` puts the page title on the rows' text edge:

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

### Flat

The sections of a page are flat cards in one column. The column is the page's layout: `gap: var(--palta-space-8)` puts the cards 32px apart. A flat card's text starts at its own inline start. Its rows reach 8px past it and a `list` section 12px, so give the column at least 12px of inline padding. With a page header above the column, set `--palta-page-header-inset` to the column's inline padding, `var(--palta-space-4)` in the example below, and the page title starts on the cards' text edge. A form around one card keeps it in the column's spacing:

```svelte
<div class="sections">
	<Card.Root variant="flat">
		<Card.Header>
			<Card.Title level={2}>Runs</Card.Title>
			<Card.Description>Time limit, retries and what happens to failed runs.</Card.Description>
		</Card.Header>
		<Card.Section padding="none">
			<Card.Row
				title="Keep failed runs"
				description="Their logs and files stay until you delete them."
			>
				{#snippet control({ props })}<Switch {...props} bind:checked={keep} />{/snippet}
			</Card.Row>
		</Card.Section>
	</Card.Root>

	<form onsubmit={save}>
		<Card.Root variant="flat">
			<Card.Header><Card.Title level={2}>Profile</Card.Title></Card.Header>
			<Card.Section>
				<Field label="Display name">
					{#snippet child({ props })}<Input {...props} bind:value={name} />{/snippet}
				</Field>
			</Card.Section>
			<Card.Footer>
				<Button type="submit" variant="primary" size="sm">Save</Button>
			</Card.Footer>
		</Card.Root>
	</form>
</div>

<style>
	.sections {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-8);
		max-inline-size: 40rem;
		padding-inline: var(--palta-space-4);
	}
</style>
```

A card is never a landmark. For the two or three sections of a long page a user would jump between, wrap the card in a `<section>` named by its title, and give each named section a title no other on the page has. Never wrap every settings group:

```svelte
<section aria-labelledby="danger-title">
	<Card.Root variant="flat">
		<Card.Header>
			<Card.Title level={2} id="danger-title">Danger zone</Card.Title>
			{#snippet actions()}
				<Button size="sm" variant="danger" aria-label="Delete server.example.net">
					Delete server
				</Button>
			{/snippet}
		</Card.Header>
	</Card.Root>
</section>
```

A `ScrollArea` that fills a `none` section to a surface card's corners sets `border-radius: var(--palta-radius-lg)` on those corners, so its focus ring follows the card's corner.

## Card.Root

| Prop      | Type                  | Default     | Notes                                |
| --------- | --------------------- | ----------- | ------------------------------------ |
| `variant` | `'surface' \| 'flat'` | `'surface'` | The look, also in `data-variant`     |
| `class`   | `ClassValue`          |             | Goes to the root, after `palta-card` |
| `ref`     | `HTMLDivElement`      |             | Bindable                             |

Renders a `<div>` with no role. Attributes it does not name go to the `<div>`. Put `Card.Header`, `Card.Section` and `Card.Footer` directly in it. The card fills its column and takes its width from it, never from its content: in a box that shrinks to fit, such as an `inline-flex` row or an `auto` grid column, give it a width.

A surface card has no padding of its own; its parts carry a 16px inset. It sits on `--palta-color-surface-panel` with `--palta-radius-lg` corners and the `--palta-shadow-card-drop` shadow. Its edge, `--palta-shadow-card`, is drawn inside the box over its content, so a full-bleed child such as a sticky header or a hovered row does not cover it. Content inside the card is clipped to its corners with `overflow: clip`, so sticky content sticks to the page's scroller. The edge paints over content up to `z-index: 1`; content inside the card above that, such as a positioned overlay, paints over the edge. To keep it under the edge, give its wrapper `isolation: isolate`.

A surface card is a box for what it holds: a `Table` in it is plain whatever its `variant`, and its sticky header fills with `--palta-color-surface-panel`; a `Callout`, a `CodeBlock` or a bare `Prose` `pre` in it draws no edge and keeps its fill, and a bubble in it draws no edge and takes a `CodeBlock`'s fill. A plain table in a `none` section starts its text 16px in, where the card's text starts, with its rows 4px inside the card; in an `md` or `list` section it lands in the same place.

A flat card has no fill, edge, drop, radius or clip. Its parts sit 24px apart, with no inset and no rule between its header and sections, and it ends at its last part's bottom. The footer has a rule above it. A `list` section reaches 12px past the card on both sides and takes back its rows' block padding, so a default-size `ListRow`'s text starts on the title's edge, its first title 24px under the part above, and its last row's text ends on the card's bottom. A `Table` in a flat card is plain unless it sets `variant="card"`; its text starts on the title's edge and its rows reach 12px past the card. Inside a box around the card, such as a `Dialog`, a table in it is plain whatever its `variant`.

## Card.Header

| Prop      | Type             | Default | Notes                                                       |
| --------- | ---------------- | ------- | ----------------------------------------------------------- |
| `actions` | `Snippet`        |         | Small buttons or a `DropdownMenu` trigger at the inline end |
| `ref`     | `HTMLDivElement` |         | Bindable                                                    |

Renders a `<div>` holding the children, a `Card.Title` and a `Card.Description`, in a column, and the actions after it. The actions rise 3px, so they center on the title's first line and reach 3px above it. When the column, at least 16rem, and the actions do not fit on one line, the actions go under the text, 12px under it, and end the header. A long title wraps and never pushes the actions out of the card. The title and the description wrap so that the last line does not hold one word alone where the browser has `text-wrap: pretty` or `balance`. Beside a one-line title with no description, `sm` actions make the header's content 25px tall. On a surface the header has 16px of padding, and a section right after it has no rule and, with `md` padding, no top padding.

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

Renders a `<div>`. On a surface, `md` is 16px on every side, for text and fields. `list` is 4px, for a `ListRowList`, whose 6px row corners then nest in the card's 10px corner. `none` has no padding, for `Card.Row`s, a `CodeBlock`, or anything that fills the card's width. A section after another section starts with a 1px `--palta-color-border-subtle` rule across the card. In a flat card no section has padding or a rule.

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

One setting, in a `none` section of a card in either variant. Give it exactly one of `href`, `control`, `group` and `action`. Attributes it does not name go to the row.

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

A row is at least 48px tall, with 10px padding above and below and 16px at each inline edge. The title is `--palta-text-body` in `--palta-color-content-primary` at `--palta-weight-regular`; the description is `--palta-text-small` in `--palta-color-content-tertiary`, at most 60ch wide, 2px under it. Both wrap, so that the last line does not hold one word alone where the browser has `text-wrap: pretty` or `balance`; only a link row's value is cut off. The control, group, action or value sits 16px after the text, centered on the row. A soft `sm` `Select.Trigger` there is as wide as its value, at least 7rem. A `RadioGroup` that is not segmented goes under the text on its inline start, 12px under the description. In a card narrower than 26rem, a Select and every group go under the text the same way, with `tall` or without, and a Select fills the row. Use controls at the Button family's `sm` height: the `sm` Select, the Switch, an `sm` Button.

Every row after the first in its section has a 1px `--palta-color-border-rule` line at its top, 16px in from both ends. A link row reaches the card's edges, and the first and last rows of the card take its corners. A link row fills with `--palta-color-state-hover` on hover, on devices with hover, and draws the focus ring 2px inside its box on keyboard focus, above the card's edge; the lines on both sides of it hide. The chevron mirrors under `dir="rtl"`.

In a flat card a row has 8px of inline padding and reaches 8px past the card on both sides, so its text starts on the title's edge and its control or chevron ends on the card's end. The line between rows runs from the text edge to the card's end. A link row's hover fill and focus ring reach 8px past the text, with `--palta-radius-md` corners. The first row of a section starts 24px under the part above it, its top padding inside that space; the last row's bottom padding reaches 10px under the card.

## Card.Footer

Renders a `<div>` with its children in a row at the inline end that wraps, 8px apart and centered on each other. On a surface it sits under a 1px `--palta-color-border-subtle` rule, 12px above and below and 16px at the inline edges, so with `sm` buttons it is 52px tall; in a flat card it sits 24px under the content, under a 1px `--palta-color-border-rule` rule with 16px between the rule and its content, and has no inline padding. Text in it is `--palta-text-small` in `--palta-color-content-tertiary`. Takes `ref`.

## Accessibility

A card is a visual group in either variant: it is not a landmark and has no role, and it never takes focus. Its title is a heading, so the page outline carries the structure; the headings of groups outside the cards are headings too. Each control, group, action and link row is its own Tab stop, in DOM order.

Every control in a `Card.Row` is named by the visible title and described by the description; a link row is named by all of its visible text. Header actions and action-row buttons name the card or the action in full, such as "Edit display name", not "Edit".

In forced colors a surface card's fill becomes `Canvas` and the shadows drop out, so the edge is drawn as a 1px `CanvasText` border; a flat card draws none. A focused link row's ring there lies over that border. The hover fill does not show.

## Styling hooks

- Root: `data-variant` (`surface` or `flat`).
- `data-slot` on each part: `card`, `card-header`, `card-header-text`, `card-header-actions`, `card-title`, `card-description`, `card-section` (with `data-padding`), `card-footer`, and on rows `card-row`, `card-row-text`, `card-row-title`, `card-row-description`, `card-row-control`, `card-row-value`, `card-row-chevron`.
- Row: `data-kind` (`link`, `control`, `group` or `action`), `data-tall`, `data-disabled`.
- The root is a size container named `palta-card`, for queries on the card's width.
