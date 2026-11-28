<script lang="ts">
	import { Button, EmptyState, Input, Sidebar, Table, Tree } from '#lib';
	import {
		iconComment,
		iconCompose,
		iconFiles,
		iconInbox,
		iconRefresh,
		iconSearch,
		iconUpload,
		iconWarning
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const hosts = [
		{ name: 'web-01', region: 'eu-west', size: 40 },
		{ name: 'web-02', region: 'eu-west', size: 40 },
		{ name: 'db-primary', region: 'us-east', size: 512 },
		{ name: 'worker-03', region: 'us-east', size: 120 }
	];

	let query = $state('gpu');
	const found = $derived(hosts.filter((host) => host.name.includes(query.trim().toLowerCase())));

	const sessions = [
		{ id: 's1', title: 'Fix the flaky login test' },
		{ id: 's2', title: 'Upgrade the build image' }
	];
	let active = $state('s1');

	let expanded = $state(['assets']);
</script>

<ComponentPage name="EmptyState" doc="empty-state">
	<Example title="Main area">
		<div class="area">
			<EmptyState title="No sessions yet" icon={iconComment}>
				Start one from a project, or press New session.
				{#snippet action()}
					<Button variant="primary" icon={iconCompose}>New session</Button>
				{/snippet}
			</EmptyState>
		</div>
	</Example>

	<Example title="No match in a table">
		<div class="column">
			<Input bind:value={query} type="search" icon={iconSearch} aria-label="Search hosts" />
			<p class="visually-hidden" role="status">
				{found.length === 1 ? '1 host' : `${found.length} hosts`}
			</p>
			<Table.Root aria-label="Hosts">
				<Table.Header>
					<Table.Row>
						<Table.Head>Name</Table.Head>
						<Table.Head>Region</Table.Head>
						<Table.Head align="end">Size</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each found as host (host.name)}
						<Table.Row>
							<Table.Cell>{host.name}</Table.Cell>
							<Table.Cell>{host.region}</Table.Cell>
							<Table.Cell align="end">{host.size} GB</Table.Cell>
						</Table.Row>
					{:else}
						<Table.Empty>
							<EmptyState title={`No hosts match "${query.trim()}"`}>
								Check the spelling, or clear the search to see every host.
								{#snippet action()}
									<Button size="sm" onclick={() => (query = '')}>Clear search</Button>
								{/snippet}
							</EmptyState>
						</Table.Empty>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>

	<Example title="Nothing waiting">
		<div class="area">
			<EmptyState title="Nothing waits on you" icon={iconInbox}>
				Sessions that need an answer show up here.
			</EmptyState>
		</div>
	</Example>

	<Example title="Load failure">
		<div class="area">
			<EmptyState title="This list did not load" icon={iconWarning}>
				Check the connection, then try again.
				{#snippet action()}
					<Button icon={iconRefresh}>Try again</Button>
				{/snippet}
			</EmptyState>
		</div>
	</Example>

	<Example title="Small, in a sidebar group">
		<div class="frame" data-ring>
			<Sidebar.Root shortcut={false}>
				<Sidebar.Panel label="Projects">
					<Sidebar.Content>
						<Sidebar.Group label="Waiting">
							<EmptyState size="sm" title="Nothing waits on you" />
						</Sidebar.Group>
						<Sidebar.Group label="storefront">
							{#snippet action()}
								<Button
									size="sm"
									variant="ghost"
									icon={iconCompose}
									aria-label="New session in storefront"
								/>
							{/snippet}
							<Sidebar.Menu>
								{#each sessions as session (session.id)}
									<Sidebar.Item>
										<Sidebar.Button
											href={`#${session.id}`}
											icon={iconComment}
											active={active === session.id}
											onclick={() => (active = session.id)}
										>
											{session.title}
										</Sidebar.Button>
									</Sidebar.Item>
								{/each}
							</Sidebar.Menu>
						</Sidebar.Group>
						<Sidebar.Group label="billing-api">
							{#snippet action()}
								<Button
									size="sm"
									variant="ghost"
									icon={iconCompose}
									aria-label="New session in billing-api"
								/>
							{/snippet}
							<EmptyState size="sm" title="No sessions yet">
								Start one with the button beside the project name.
							</EmptyState>
						</Sidebar.Group>
					</Sidebar.Content>
				</Sidebar.Panel>
				<Sidebar.Inset>
					<div class="bar"><Sidebar.Trigger /></div>
					<div class="inset-body">
						<EmptyState title="No session open">
							Pick a session from the list, or start a new one.
							{#snippet action()}
								<Button variant="primary" icon={iconCompose}>New session</Button>
							{/snippet}
						</EmptyState>
					</div>
				</Sidebar.Inset>
			</Sidebar.Root>
		</div>
	</Example>

	<Example title="Small, in a tree and a panel">
		<div class="panels">
			<div class="panel">
				<Tree.Root label="Files" bind:expanded>
					<Tree.Item value="assets" label="assets">
						{#snippet empty()}
							<EmptyState size="sm" title="Empty folder">
								{#snippet action()}
									<Button size="sm" icon={iconUpload}>Upload</Button>
								{/snippet}
							</EmptyState>
						{/snippet}
					</Tree.Item>
					<Tree.Item value="src" label="src">
						{#snippet items()}
							<Tree.Item value="src/main.ts">main.ts</Tree.Item>
							<Tree.Item value="src/routes.ts">routes.ts</Tree.Item>
						{/snippet}
					</Tree.Item>
					<Tree.Item value="README.md">README.md</Tree.Item>
				</Tree.Root>
			</div>
			<div class="panel padded">
				<EmptyState size="sm" title="No attachments" icon={iconFiles}>
					Files you attach to this session show up here.
					{#snippet action()}
						<Button size="sm" icon={iconUpload}>Attach files</Button>
					{/snippet}
				</EmptyState>
			</div>
		</div>
	</Example>
</ComponentPage>

<style>
	.area {
		display: flex;
		align-items: center;
		justify-content: center;
		inline-size: 100%;
		min-block-size: 18rem;
	}

	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.frame {
		inline-size: 100%;
		block-size: 26rem;
		overflow: hidden;
		border-radius: var(--palta-radius-lg);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.frame :global(.palta-sidebar-root) {
		block-size: 100%;
	}

	.bar {
		padding: var(--palta-space-2);
	}

	.inset-body {
		display: flex;
		align-items: center;
		justify-content: center;
		min-block-size: 18rem;
	}

	.panels {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.panel {
		flex: 1 1 14rem;
		max-inline-size: 18rem;
		padding: var(--palta-space-1);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
	}

	.panel.padded {
		padding-inline: var(--palta-space-3);
	}

	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* Forced colors drop the panels' fill, so they take an outline. */
	@media (forced-colors: active) {
		.panel {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}
</style>
