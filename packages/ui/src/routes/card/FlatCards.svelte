<!--
Flat cards in a 32px column: a form, a table under a header action, a list of rows, a long header,
and a danger zone, in a region named by its title while `landmark` is set. A region's name is
unique on the page, so a second copy of these cards leaves it unset.
-->
<script lang="ts">
	import { Button, Card, Field, Input, ListRow, ListRowList, Switch, Table } from '#lib';

	let { landmark = true }: { landmark?: boolean } = $props();

	const id = $props.id();
	const dangerId = `${id}-danger`;
	const host = 'build-runner-eu-west-1-a7f3c9e2b5d84f16a0c2e9b7d3f1.internal';

	const webhooks = [
		{ name: 'Deploys', last: '2 min ago' },
		{ name: 'Chat alerts', last: '1 hour ago' },
		{ name: 'On-call', last: '3 days ago' }
	];

	const workers = [
		{ id: 'worker-eu-west-1', status: 'success', label: 'Online', meta: '2 runs' },
		{ id: 'worker-eu-west-2', status: 'success', label: 'Online', meta: 'Idle' },
		{ id: 'worker-us-east-1', status: 'danger', label: 'Offline', meta: '5 hours ago' }
	] as const;

	let name = $state('build-server');
	let showEmail = $state(false);
</script>

<div class="column">
	<form onsubmit={(event) => event.preventDefault()}>
		<Card.Root variant="flat">
			<Card.Header>
				<Card.Title level={3}>Profile</Card.Title>
				<Card.Description>Shown to the other members of this server.</Card.Description>
			</Card.Header>
			<Card.Section>
				<div class="fields">
					<Field label="Display name" description="Up to 32 characters.">
						{#snippet child({ props })}<Input {...props} bind:value={name} />{/snippet}
					</Field>
					<Field label="Show my email to members">
						{#snippet child({ props })}<Switch {...props} bind:checked={showEmail} />{/snippet}
					</Field>
				</div>
			</Card.Section>
			<Card.Footer>
				<Button size="sm" type="reset">Reset</Button>
				<Button size="sm" type="submit" variant="primary">Save</Button>
			</Card.Footer>
		</Card.Root>
	</form>

	<Card.Root variant="flat">
		<Card.Header>
			<Card.Title level={3}>Webhooks</Card.Title>
			<Card.Description>Calls sent when a run ends.</Card.Description>
			{#snippet actions()}
				<Button size="sm">Add webhook</Button>
			{/snippet}
		</Card.Header>
		<Card.Section padding="none">
			<Table.Root aria-label="Webhooks">
				<Table.Header>
					<Table.Row>
						<Table.Head>Name</Table.Head>
						<Table.Head align="end">Last call</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each webhooks as hook (hook.name)}
						<Table.Row>
							<Table.Cell>{hook.name}</Table.Cell>
							<Table.Cell align="end">{hook.last}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Section>
	</Card.Root>

	<Card.Root variant="flat">
		<Card.Header><Card.Title level={3}>Workers</Card.Title></Card.Header>
		<Card.Section padding="list">
			<ListRowList label="Workers">
				{#each workers as worker (worker.id)}
					<ListRow
						href="#{worker.id}"
						title={worker.id}
						status={worker.status}
						statusLabel={worker.label}
						meta={worker.meta}
					/>
				{/each}
			</ListRowList>
		</Card.Section>
	</Card.Root>

	<Card.Root variant="flat">
		<Card.Header>
			<Card.Title level={3}>{host}</Card.Title>
			<Card.Description>
				Runs scheduled jobs for the eu-west region. It takes new runs while it has a free slot, and
				finishes the runs it holds before a restart. Removing it cancels its queued runs.
			</Card.Description>
			{#snippet actions()}
				<Button size="sm" aria-label="Restart {host}">Restart</Button>
				<Button size="sm" aria-label="Remove {host}">Remove</Button>
			{/snippet}
		</Card.Header>
	</Card.Root>

	<section aria-labelledby={landmark ? dangerId : undefined}>
		<Card.Root variant="flat">
			<Card.Header>
				<Card.Title level={3} id={dangerId}>Danger zone</Card.Title>
				<Card.Description
					>Deleting the server removes its runs, files and API keys.</Card.Description
				>
				{#snippet actions()}
					<Button size="sm" variant="danger" aria-label="Delete server.example.net">
						Delete server
					</Button>
				{/snippet}
			</Card.Header>
		</Card.Root>
	</section>
</div>

<style>
	/* The cards' text starts 16px in, so the rows have room to reach past it. */
	.column {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-8);
		box-sizing: border-box;
		inline-size: 100%;
		max-inline-size: 40rem;
		padding-inline: var(--palta-space-4);
	}

	.fields {
		display: grid;
		gap: var(--palta-space-4);
	}
</style>
