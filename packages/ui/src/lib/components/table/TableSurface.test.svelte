<!--
A table with a sticky header and no `variant`, "Unset", in an open `Dialog.Content` or
`Popover.Content`, or in a `Card.Section`. `selected` selects its body row.
-->
<script lang="ts">
	import * as Card from '../card/index.js';
	import * as Dialog from '../dialog/index.js';
	import * as Popover from '../popover/index.js';
	import * as Table from './index.js';

	let {
		surface,
		selected = false
	}: { surface: 'dialog' | 'popover' | 'card'; selected?: boolean } = $props();
</script>

{#snippet table()}
	<Table.Root aria-label="Unset" stickyHeader>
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
			{@render table()}
		</Dialog.Content>
	</Dialog.Root>
{:else if surface === 'popover'}
	<Popover.Root open>
		<Popover.Trigger>Hosts</Popover.Trigger>
		<Popover.Content aria-label="Hosts">
			{@render table()}
		</Popover.Content>
	</Popover.Root>
{:else}
	<Card.Root>
		<Card.Section padding="none">
			{@render table()}
		</Card.Section>
	</Card.Root>
{/if}
