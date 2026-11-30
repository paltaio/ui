<!--
`view` picks what renders after a Start field:
- `parts`: three cards. `form-card` holds a header, an `md`, a `none` and a `list` section and a
  footer, with a "Daemons" link row in the `none` section; `heading-card` a header with an "Add
  key" action and a `none` section; the third an `md` section alone. Each part has a test id.
- `rows`: one card, `card`, of `width` and `variant` with a `none` section of `rows`, each with its
  id as test id, under a header, `header`, titled `heading` when it is given.
- `stacking`: in a positioned box, a `z-index: 1` box, `outside`, placed before a card and over
  the top of a `z-index: 1` block, `block`, that fills the card's `none` section.
- `sticky`: a 240px scroller, `scroller`, holding a card whose `none` section starts with a
  sticky bar, `bar`, over 800px of content.
- `header`: a card of `width` whose header holds a title of one 60-character word and an `sm`
  icon button, "Actions for the card", in `actions`.
- `actions`: a card, `card`, of `width` and `variant` whose header, `header`, holds the title
  "Webhooks", `description` when it is given, and two `sm` buttons in `actions`; then an `md`
  section, `section`.
- `flat-parts`: a 480px flat card, `card`, with a header, `header` (title and description), an `md`
  section, `first`, holding a 40px box, `box`, a second `md` section, `second`, and a footer,
  `footer`, holding an `sm` button, `save`; then a surface card, `surface-card`, with a title.
- `list`: a 480px card of `variant`, `card`, with a header, `header`, and a `list` section holding a
  `ListRowList` of two link `ListRow`s, `first-row` and `second-row`.
- `table`: a card of `variant` with a header titled "Webhooks" and a `none` section holding a
  `Table` without `variant`, "Webhooks"; with `inDialog` the card is in an open `Dialog`.
-->
<script module lang="ts">
	export interface Row {
		id: string;
		/** `switch`, `select` and `action` render their control; `radio` and `segmented` a group. */
		kind: 'link' | 'switch' | 'select' | 'radio' | 'segmented' | 'action';
		title: string;
		description?: string;
		/** The value of a link row. */
		value?: string;
		tall?: boolean;
		/** Disables the row and its control. */
		disabled?: boolean;
	}
</script>

<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import { iconMore } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import * as RadioGroup from '../radio-group/index.js';
	import * as Select from '../select/index.js';
	import Switch from '../switch/Switch.svelte';
	import * as Dialog from '../dialog/index.js';
	import ListRow from '../list-row/ListRow.svelte';
	import ListRowList from '../list-row/ListRowList.svelte';
	import * as Table from '../table/index.js';
	import * as Card from './index.js';

	let {
		view,
		rows = [],
		width = '320px',
		dir = 'ltr',
		variant,
		heading,
		description,
		inDialog = false
	}: {
		view:
			| 'parts'
			| 'rows'
			| 'stacking'
			| 'sticky'
			| 'header'
			| 'actions'
			| 'flat-parts'
			| 'list'
			| 'table';
		rows?: Row[];
		width?: string;
		dir?: Direction;
		variant?: 'surface' | 'flat';
		heading?: string;
		description?: string;
		inDialog?: boolean;
	} = $props();

	const models = [
		{ value: 'fast', label: 'Fast' },
		{ value: 'balanced', label: 'Balanced' }
	];
</script>

{#snippet row(row: Row)}
	{#if row.kind === 'link'}
		<Card.Row
			title={row.title}
			description={row.description}
			href={`#${row.id}`}
			value={row.value}
			disabled={row.disabled}
			data-testid={row.id}
		/>
	{:else if row.kind === 'switch'}
		<Card.Row
			title={row.title}
			description={row.description}
			tall={row.tall}
			disabled={row.disabled}
			data-testid={row.id}
		>
			{#snippet control({ props })}
				<Switch {...props} disabled={row.disabled} />
			{/snippet}
		</Card.Row>
	{:else if row.kind === 'select'}
		<Card.Row title={row.title} description={row.description} tall={row.tall} data-testid={row.id}>
			{#snippet control({ props })}
				<Select.Root items={models} value="balanced">
					<Select.Trigger {...props} size="sm" />
					<Select.Content>
						{#each models as model (model.value)}
							<Select.Item value={model.value}>{model.label}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Card.Row>
	{:else if row.kind === 'radio' || row.kind === 'segmented'}
		<Card.Row title={row.title} description={row.description} data-testid={row.id}>
			{#snippet group({ props })}
				<RadioGroup.Root
					{...props}
					variant={row.kind === 'segmented' ? 'segmented' : 'radio'}
					value="always"
				>
					<RadioGroup.Item value="always">Always</RadioGroup.Item>
					<RadioGroup.Item value="never">Never</RadioGroup.Item>
				</RadioGroup.Root>
			{/snippet}
		</Card.Row>
	{:else}
		<Card.Row title={row.title} description={row.description} data-testid={row.id}>
			{#snippet action({ props })}
				<Button {...props} size="sm" aria-label={row.title}>Sign out</Button>
			{/snippet}
		</Card.Row>
	{/if}
{/snippet}

<input aria-label="Start" />

<Config {dir}>
	<div
		{dir}
		style:padding="var(--palta-space-4)"
		style:background-color="var(--palta-color-surface-canvas)"
	>
		{#if view === 'parts'}
			<div style:display="grid" style:gap="var(--palta-space-4)" style:inline-size="480px">
				<Card.Root data-testid="form-card">
					<Card.Header data-testid="a-header">
						<Card.Title level={3}>Display name</Card.Title>
						<Card.Description>Shown on sessions you start.</Card.Description>
					</Card.Header>
					<Card.Section data-testid="a-md">The name other members see.</Card.Section>
					<Card.Section padding="none" data-testid="a-none">
						<Card.Row title="Daemons" href="#daemons" value="3 paired" />
					</Card.Section>
					<Card.Section padding="list" data-testid="a-list">Two keys.</Card.Section>
					<Card.Footer data-testid="a-footer">
						<Button size="sm" variant="primary">Save</Button>
					</Card.Footer>
				</Card.Root>
				<Card.Root data-testid="heading-card">
					<Card.Header data-testid="b-header">
						<Card.Title level={5}>Keys</Card.Title>
						{#snippet actions()}
							<Button size="sm">Add key</Button>
						{/snippet}
					</Card.Header>
					<Card.Section padding="none" data-testid="b-none">Two keys.</Card.Section>
				</Card.Root>
				<Card.Root>
					<Card.Section data-testid="c-md">One runner is paired.</Card.Section>
				</Card.Root>
			</div>
		{:else if view === 'rows'}
			<div style:inline-size={width}>
				<Card.Root {variant} data-testid="card">
					{#if heading}
						<Card.Header data-testid="header">
							<Card.Title level={3}>{heading}</Card.Title>
						</Card.Header>
					{/if}
					<Card.Section padding="none">
						{#each rows as entry (entry.id)}
							{@render row(entry)}
						{/each}
					</Card.Section>
				</Card.Root>
			</div>
		{:else if view === 'stacking'}
			<div style:position="relative" style:inline-size="320px">
				<div
					data-testid="outside"
					style:position="absolute"
					style:z-index="1"
					style:inset-block-start="0"
					style:inset-inline-start="0"
					style:inline-size="160px"
					style:block-size="24px"
					style:background-color="var(--palta-color-surface-overlay)"
				></div>
				<Card.Root>
					<Card.Section padding="none">
						<div
							data-testid="block"
							style:position="relative"
							style:z-index="1"
							style:block-size="48px"
							style:background-color="var(--palta-color-status-info)"
						></div>
					</Card.Section>
				</Card.Root>
			</div>
		{:else if view === 'sticky'}
			<div data-testid="scroller" style:overflow="auto" style:block-size="240px">
				<Card.Root>
					<Card.Section padding="none">
						<div
							data-testid="bar"
							style:position="sticky"
							style:inset-block-start="0"
							style:block-size="32px"
							style:background-color="var(--palta-color-surface-overlay)"
						></div>
						<div style:block-size="800px"></div>
					</Card.Section>
				</Card.Root>
			</div>
		{:else if view === 'actions'}
			<div style:inline-size={width}>
				<Card.Root {variant} data-testid="card">
					<Card.Header data-testid="header">
						<Card.Title level={3}>Webhooks</Card.Title>
						{#if description}
							<Card.Description>{description}</Card.Description>
						{/if}
						{#snippet actions()}
							<Button size="sm" aria-label="Test every webhook">Test</Button>
							<Button size="sm" aria-label="Add a webhook">Add</Button>
						{/snippet}
					</Card.Header>
					<Card.Section data-testid="section">Calls sent when a run ends.</Card.Section>
				</Card.Root>
			</div>
		{:else if view === 'flat-parts'}
			<div style:display="grid" style:gap="var(--palta-space-4)" style:inline-size="480px">
				<Card.Root variant="flat" data-testid="card">
					<Card.Header data-testid="header">
						<Card.Title level={3}>Profile</Card.Title>
						<Card.Description>Shown on runs you start.</Card.Description>
					</Card.Header>
					<Card.Section data-testid="first">
						<div data-testid="box" style:block-size="40px"></div>
					</Card.Section>
					<Card.Section data-testid="second">Up to 32 characters.</Card.Section>
					<Card.Footer data-testid="footer">
						<Button size="sm" variant="primary" data-testid="save">Save</Button>
					</Card.Footer>
				</Card.Root>
				<Card.Root data-testid="surface-card">
					<Card.Header>
						<Card.Title level={3}>Profile</Card.Title>
					</Card.Header>
				</Card.Root>
			</div>
		{:else if view === 'list'}
			<div style:inline-size="480px">
				<Card.Root {variant} data-testid="card">
					<Card.Header data-testid="header">
						<Card.Title level={3}>Workers</Card.Title>
					</Card.Header>
					<Card.Section padding="list">
						<ListRowList label="Workers">
							<ListRow href="#worker-1" title="worker-eu-west-1" data-testid="first-row" />
							<ListRow href="#worker-2" title="worker-eu-west-2" data-testid="second-row" />
						</ListRowList>
					</Card.Section>
				</Card.Root>
			</div>
		{:else if view === 'table'}
			{#snippet card()}
				<Card.Root {variant}>
					<Card.Header>
						<Card.Title level={3}>Webhooks</Card.Title>
					</Card.Header>
					<Card.Section padding="none">
						<Table.Root aria-label="Webhooks">
							<Table.Header>
								<Table.Row>
									<Table.Head>Name</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								<Table.Row>
									<Table.Cell>Build finished</Table.Cell>
								</Table.Row>
							</Table.Body>
						</Table.Root>
					</Card.Section>
				</Card.Root>
			{/snippet}
			{#if inDialog}
				<Dialog.Root open>
					<Dialog.Trigger>Webhooks</Dialog.Trigger>
					<Dialog.Content>
						<Dialog.Title>Webhooks</Dialog.Title>
						{@render card()}
					</Dialog.Content>
				</Dialog.Root>
			{:else}
				{@render card()}
			{/if}
		{:else}
			<div style:inline-size={width}>
				<Card.Root data-testid="card">
					<Card.Header>
						<Card.Title level={3}>{'x'.repeat(60)}</Card.Title>
						{#snippet actions()}
							<Button size="sm" variant="ghost" icon={iconMore} aria-label="Actions for the card" />
						{/snippet}
					</Card.Header>
				</Card.Root>
			</div>
		{/if}
	</div>
</Config>
