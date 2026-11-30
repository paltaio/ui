<!--
A table of hosts, "Inner", inside one `parent`: an open Dialog or Popover, a HoverCard whose
trigger, "hosts", opens it on a press, a surface Card's `md` or `list` section, the cell of a card
table, an open ToolCall, the preview of a Question's checked option, a Callout, or a bubble's
body. With `code` its row also holds a CodeBlock.
-->
<script lang="ts" module>
	export type FramedParent =
		| 'dialog'
		| 'popover'
		| 'hover-card'
		| 'card'
		| 'card-list'
		| 'cell'
		| 'tool-call'
		| 'question'
		| 'callout'
		| 'bubble';
</script>

<script lang="ts">
	import {
		Callout,
		Card,
		CodeBlock,
		Dialog,
		HoverCard,
		Message,
		Popover,
		Question,
		Table,
		ToolCall
	} from '#lib';
	import type { TableVariant } from '#lib';

	let {
		parent,
		variant,
		code = false
	}: { parent: FramedParent; variant?: TableVariant; code?: boolean } = $props();
</script>

{#snippet inner()}
	<Table.Root aria-label="Inner" {variant}>
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				{#if code}
					<Table.Head>Command</Table.Head>
				{/if}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			<Table.Row>
				<Table.Cell>host-01</Table.Cell>
				{#if code}
					<Table.Cell><CodeBlock code="uptime" /></Table.Cell>
				{/if}
			</Table.Row>
		</Table.Body>
	</Table.Root>
{/snippet}

<input aria-label="Start" />

<div style:inline-size="480px">
	{#if parent === 'dialog'}
		<Dialog.Root open>
			<Dialog.Trigger>Hosts</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Title>Hosts</Dialog.Title>
				{@render inner()}
			</Dialog.Content>
		</Dialog.Root>
	{:else if parent === 'popover'}
		<Popover.Root open>
			<Popover.Trigger>Hosts</Popover.Trigger>
			<Popover.Content aria-label="Hosts">{@render inner()}</Popover.Content>
		</Popover.Root>
	{:else if parent === 'hover-card'}
		<p>
			The
			<HoverCard.Root>
				<HoverCard.Trigger>hosts</HoverCard.Trigger>
				<HoverCard.Content aria-label="Hosts">{@render inner()}</HoverCard.Content>
			</HoverCard.Root>
			of the pool.
		</p>
	{:else if parent === 'card' || parent === 'card-list'}
		<Card.Root>
			<Card.Section padding={parent === 'card' ? 'md' : 'list'}>{@render inner()}</Card.Section>
		</Card.Root>
	{:else if parent === 'cell'}
		<Table.Root aria-label="Outer" variant="card">
			<Table.Header>
				<Table.Row>
					<Table.Head>Pool</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				<Table.Row>
					<Table.Cell>{@render inner()}</Table.Cell>
				</Table.Row>
			</Table.Body>
		</Table.Root>
	{:else if parent === 'tool-call'}
		<ToolCall.Root status="done" open>
			<ToolCall.Trigger name="list_hosts">eu-west</ToolCall.Trigger>
			<ToolCall.Content>{@render inner()}</ToolCall.Content>
		</ToolCall.Root>
	{:else if parent === 'question'}
		<Question
			questions={[
				{
					id: 'pool',
					prompt: 'Which pool runs the job?',
					kind: 'single',
					options: [{ label: 'Shared', preview: 'host-01' }, { label: 'Dedicated' }]
				}
			]}
			status="pending"
			value={{ pool: { selected: ['Shared'] } }}
		>
			{#snippet preview()}
				{@render inner()}
			{/snippet}
		</Question>
	{:else if parent === 'callout'}
		<Callout title="Hosts">{@render inner()}</Callout>
	{:else}
		<Message.Root variant="bubble" label="Hosts">
			<Message.Body>{@render inner()}</Message.Body>
		</Message.Root>
	{/if}
</div>
