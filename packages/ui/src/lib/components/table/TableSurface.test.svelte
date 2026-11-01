<!--
Two tables with sticky headers in an open `Dialog.Content` or `Popover.Content`, or in a
`Card.Section`: "Unset" without `variant`, and "Card" with `variant="card"`. `selected` selects the
body row of each.
-->
<script lang="ts">
	import * as Card from '../card/index.js';
	import * as Dialog from '../dialog/index.js';
	import * as Popover from '../popover/index.js';
	import * as Table from './index.js';
	import type { TableVariant } from './types.js';

	let {
		surface,
		selected = false
	}: { surface: 'dialog' | 'popover' | 'card'; selected?: boolean } = $props();
</script>

{#snippet table(name: string, variant?: TableVariant)}
	<Table.Root aria-label={name} {variant} stickyHeader>
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			<Table.Row {selected}>
				<Table.Cell>host-01</Table.Cell>
			</Table.Row>
		</Table.Body>
	</Table.Root>
{/snippet}

{#if surface === 'dialog'}
	<Dialog.Root open>
		<Dialog.Trigger>Hosts</Dialog.Trigger>
		<Dialog.Content>
			<Dialog.Title>Hosts</Dialog.Title>
			{@render table('Unset')}
			{@render table('Card', 'card')}
		</Dialog.Content>
	</Dialog.Root>
{:else if surface === 'popover'}
	<Popover.Root open>
		<Popover.Trigger>Hosts</Popover.Trigger>
		<Popover.Content aria-label="Hosts">
			{@render table('Unset')}
			{@render table('Card', 'card')}
		</Popover.Content>
	</Popover.Root>
{:else}
	<Card.Root>
		<Card.Section padding="none">
			{@render table('Unset')}
			{@render table('Card', 'card')}
		</Card.Section>
	</Card.Root>
{/if}
