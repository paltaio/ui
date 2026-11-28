<script lang="ts">
	import {
		Badge,
		Button,
		Config,
		ListRow,
		ListRowContent,
		ListRowList,
		Sidebar,
		Switch,
		Time,
		Tree
	} from '#lib';
	import { iconFiles, iconHome, iconInbox, iconProject, iconSettings } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import ActionsMenu from './ActionsMenu.svelte';
	import ListKeys from './ListKeys.svelte';
	import {
		day,
		docs,
		hour,
		minute,
		now,
		pinned,
		pipeline,
		recent,
		type Session,
		type Step
	} from './data.js';

	let chosen = $state('');
	let action = $state('');
	let emailMe = $state(true);
	let notifyFailed = $state(true);
	let notifyWaiting = $state(false);
	let sidebarOpen = $state(true);
	let active = $state('s2');

	let treeSelected = $state('browser');
	let treeExpanded = $state(['release', 'build', 'test']);

	const long = 'Storage costs across every region, team and project for the last two quarters';
	const word = 'x'.repeat(60);
</script>

{#snippet time(ago: number)}<Time
		value={now - ago}
		relative
		exact={false}
		timeZone="UTC"
	/>{/snippet}

{#snippet twoLines()}
	<ul class="rows" role="list">
		{#each docs as doc (doc.id)}
			<ListRow
				element="li"
				href={`#${doc.id}`}
				title={doc.title}
				description={doc.project}
				{...doc.status}
				unread={doc.unread}
				selected={doc.selected}
				disabled={doc.disabled}
			>
				{#snippet meta()}{@render time(doc.ago)}{/snippet}
			</ListRow>
		{/each}
	</ul>
{/snippet}

{#snippet withActions()}
	<div class="column">
		<ul class="rows" role="list">
			{#each docs as doc (doc.id)}
				<ListRow
					element="li"
					href={`#${doc.id}`}
					title={doc.title}
					description={doc.project}
					{...doc.status}
					unread={doc.unread}
					selected={doc.selected}
					disabled={doc.disabled}
				>
					{#snippet meta()}{@render time(doc.ago)}{/snippet}
					{#snippet actions()}
						<ActionsMenu
							title={doc.title}
							onChoose={(name) => (action = `${name}: ${doc.title}`)}
						/>
					{/snippet}
				</ListRow>
			{/each}
			<ListRow element="li" href="#team-notes" title="Team notes" icon={iconFiles} unread={3}>
				{#snippet meta()}{@render time(5 * minute)}{/snippet}
				{#snippet actions()}
					<ActionsMenu title="Team notes" onChoose={(name) => (action = `${name}: Team notes`)} />
				{/snippet}
			</ListRow>
		</ul>
		<output>Last action: {action || 'none'}</output>
	</div>
{/snippet}

{#snippet sessionRow(session: Session)}
	<Sidebar.Item>
		<Sidebar.Button
			href={`#${session.id}`}
			active={active === session.id}
			disabled={session.disabled}
			tooltip={session.title}
			onclick={() => (active = session.id)}
		>
			<ListRowContent
				size="sm"
				title={session.title}
				description={session.project}
				{...session.status}
				unread={session.unread}
			>
				{#snippet meta()}{@render time(session.ago)}{/snippet}
			</ListRowContent>
		</Sidebar.Button>
		<Sidebar.Action>
			<ActionsMenu title={session.title} />
		</Sidebar.Action>
	</Sidebar.Item>
{/snippet}

{#snippet step(item: Step)}
	<Tree.Item value={item.id} label={item.title}>
		{#snippet row()}
			<ListRowContent title={item.title} {...item.status}>
				{#snippet meta()}{@render time(item.ago)}{/snippet}
			</ListRowContent>
		{/snippet}
		{#snippet items()}
			{#each item.steps ?? [] as child (child.id)}
				{@render step(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

{#snippet longRows(wrap: boolean)}
	<ul class="rows" role="list">
		<ListRow element="li" href="#long" title={long} description={long} {wrap} unread={4}>
			{#snippet meta()}{@render time(3 * hour)}{/snippet}
		</ListRow>
		<ListRow element="li" href="#word" title={word} description={word} {wrap} icon={iconFiles}>
			{#snippet meta()}{@render time(day)}{/snippet}
		</ListRow>
	</ul>
{/snippet}

<ComponentPage name="ListRow" imports={['ListRow', 'ListRowContent', 'ListRowList']} doc="list-row">
	<Example title="Kinds">
		<div class="column">
			<ul class="rows" role="list">
				<ListRow element="li" href="#overview" title="Project overview" icon={iconHome} />
				<ListRow
					element="li"
					onSelect={() => (chosen = 'Open the inbox')}
					title="Open the inbox"
					icon={iconInbox}
				/>
				<ListRow element="li" title="Email me" description="When a run fails." icon={iconSettings}>
					{#snippet end()}<Switch bind:checked={emailMe} aria-label="Email me" />{/snippet}
				</ListRow>
			</ul>
			<output>Last chosen: {chosen || 'none'}</output>
		</div>
	</Example>

	<Example title="Two lines">
		<Config {now}>{@render twoLines()}</Config>
	</Example>

	<Example title="Actions">
		<Config {now}>{@render withActions()}</Config>
	</Example>

	<Example title="In a sidebar">
		<div class="frame" data-ring>
			<Config {now}>
				<Sidebar.Root bind:open={sidebarOpen} shortcut={false}>
					<Sidebar.Panel label="Sessions">
						<Sidebar.Content>
							<Sidebar.Group label="Pinned">
								<Sidebar.Menu>
									{#each pinned as session (session.id)}
										{@render sessionRow(session)}
									{/each}
								</Sidebar.Menu>
							</Sidebar.Group>
							<Sidebar.Group label="Recent">
								<Sidebar.Menu>
									{#each recent as session (session.id)}
										{@render sessionRow(session)}
									{/each}
								</Sidebar.Menu>
							</Sidebar.Group>
						</Sidebar.Content>
					</Sidebar.Panel>
					<Sidebar.Inset>
						<div class="bar"><Sidebar.Trigger /></div>
					</Sidebar.Inset>
				</Sidebar.Root>
			</Config>
		</div>
	</Example>

	<Example title="In a tree">
		<div class="tree">
			<Config {now}>
				<Tree.Root label="Pipeline" bind:selected={treeSelected} bind:expanded={treeExpanded}>
					{#each pipeline as item (item.id)}
						{@render step(item)}
					{/each}
				</Tree.Root>
			</Config>
		</div>
	</Example>

	<Example title="In a card">
		<div class="cards">
			<div class="card">
				<Config {now}>
					<ListRowList label="Projects">
						<ListRow
							href="#web"
							title="web"
							description="Storefront and checkout"
							icon={iconProject}
						>
							{#snippet meta()}{@render time(3 * minute)}{/snippet}
						</ListRow>
						<ListRow
							href="#billing"
							title="billing"
							description="Invoices and plans"
							icon={iconProject}
						>
							{#snippet meta()}{@render time(2 * hour)}{/snippet}
						</ListRow>
						<ListRow
							href="#docs"
							title="docs"
							description="Public documentation"
							icon={iconProject}
						>
							{#snippet meta()}{@render time(4 * day)}{/snippet}
						</ListRow>
					</ListRowList>
				</Config>
			</div>
			<div class="card">
				<ListRow title="Failed runs" description="Email me when a run fails.">
					{#snippet end()}
						<Switch bind:checked={notifyFailed} aria-label="Email me when a run fails" />
					{/snippet}
				</ListRow>
				<ListRow title="Waiting sessions" description="Email me when a session waits on me.">
					{#snippet end()}
						<Switch bind:checked={notifyWaiting} aria-label="Email me when a session waits on me" />
					{/snippet}
				</ListRow>
				<ListRow title="Plan" description="Renews on the first of each month.">
					{#snippet end()}<Badge>Team</Badge>{/snippet}
				</ListRow>
				<ListRow title="Sessions" description="Sign out of every other device.">
					{#snippet end()}<Button size="sm">Sign out</Button>{/snippet}
				</ListRow>
			</div>
		</div>
	</Example>

	<Example title="Long text">
		<Config {now}>
			<div class="long">
				<div class="narrow">{@render longRows(false)}</div>
				<div class="narrow">{@render longRows(true)}</div>
				<div class="wide">{@render longRows(false)}</div>
				<div class="wide">{@render longRows(true)}</div>
			</div>
		</Config>
	</Example>

	<Example title="Right to left">
		<Config dir="rtl" {now}>
			<div class="column" dir="rtl">
				{@render twoLines()}
				{@render withActions()}
			</div>
		</Config>
	</Example>

	<Example title="List keys">
		<ListKeys />
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: min(100%, 28rem);
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: 1px;
		margin: 0;
		padding: 0;
		inline-size: min(100%, 28rem);
	}

	.frame {
		inline-size: 100%;
		block-size: 20rem;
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

	.tree {
		inline-size: min(100%, 24rem);
	}

	.cards {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 28rem);
	}

	.card {
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: var(--palta-space-1);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-card);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.long {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.narrow {
		inline-size: min(100%, 320px);
	}

	.wide {
		inline-size: min(100%, 720px);
	}

	.long .rows {
		inline-size: 100%;
	}

	/* Forced colors drop the cards' box-shadow ring, so they take an outline. */
	@media (forced-colors: active) {
		.card {
			outline: 1px solid CanvasText;
		}
	}
</style>
