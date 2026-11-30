<!--
A surface Card holding a table, and a Dialog holding a Callout, a CodeBlock and a table. The card's
table sets `variant="card"` and renders plain, its text on the card's inset; in the dialog the
Callout, the CodeBlock and the table draw no edge of their own.
-->
<script lang="ts">
	import { Button, Callout, Card, CodeBlock, Dialog, Table } from '#lib';
	import { formatSize, hostsWithIds } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	const hosts = hostsWithIds.slice(0, 4);
	const drain = 'hostctl drain build-01 --wait';
</script>

<div class="framed">
	<Card.Root>
		<Card.Header>
			<Card.Title level={3}>Recent hosts</Card.Title>
		</Card.Header>
		<Card.Section>
			<Table.Root aria-label="Recent hosts" variant="card">
				<Table.Header>
					<Table.Row>
						<Table.Head>Name</Table.Head>
						<Table.Head>Status</Table.Head>
						<Table.Head type="number">Size</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each hosts as host (host.name)}
						<Table.Row>
							<Table.Cell>{host.name}</Table.Cell>
							<Table.Cell><HostStatus status={host.status} /></Table.Cell>
							<Table.Cell type="number">{formatSize(host.size)}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Section>
	</Card.Root>

	<div>
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Drain build-01</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Drain build-01</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body>
					<div class="body">
						<Callout tone="warning" title="2 jobs are running">
							No new jobs start on the host. The drain waits for both to finish.
						</Callout>
						<CodeBlock code={drain} language="sh" />
						<Table.Root aria-label="Jobs on build-01" variant="card">
							<Table.Header>
								<Table.Row>
									<Table.Head>Job</Table.Head>
									<Table.Head type="time">Started</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								<Table.Row>
									<Table.Cell>Nightly build</Table.Cell>
									<Table.Cell type="time">02:00</Table.Cell>
								</Table.Row>
								<Table.Row>
									<Table.Cell>Image cleanup</Table.Cell>
									<Table.Cell type="time">02:15</Table.Cell>
								</Table.Row>
							</Table.Body>
						</Table.Root>
					</div>
				</Dialog.Body>
				<Dialog.Footer>
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props}>Cancel</Button>
						{/snippet}
					</Dialog.Close>
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} variant="primary">Drain</Button>
						{/snippet}
					</Dialog.Close>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	</div>
</div>

<style>
	.framed {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-4);
		inline-size: min(100%, 40rem);
	}

	.body {
		display: grid;
		gap: var(--palta-space-3);
	}
</style>
