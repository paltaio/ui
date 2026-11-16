<script lang="ts">
	import type { Snippet } from 'svelte';
	import {
		Breadcrumb,
		Button,
		ButtonGroup,
		Config,
		DropdownMenu,
		PageHeader,
		Sidebar,
		StatusBadge,
		Table,
		type BreadcrumbItem,
		type PageHeaderVariant
	} from '#lib';
	import { iconGit, iconHome, iconMore } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const lineage: BreadcrumbItem[] = [
		{ id: 'planner', label: 'Planner', href: '#planner', status: 'success', statusLabel: 'Done' },
		{ id: 'fixer', label: 'Fixer', href: '#fixer', status: 'progress', statusLabel: 'Running' },
		{ id: 'tests', label: 'Test writer', status: 'progress', statusLabel: 'Running' }
	];
	const longTitle =
		'Move the nightly release pipelines off the shared build runners and onto the dedicated pool in eu-west before the freeze';
	const servers = [
		{ name: 'build-01', region: 'eu-west', sessions: 4 },
		{ name: 'build-02', region: 'eu-west', sessions: 2 },
		{ name: 'runner-us-east', region: 'us-east', sessions: 7 }
	];
	const crowdedActions = [
		{ label: 'Export' },
		{ label: 'Import' },
		{ label: 'Invite members', primary: true }
	];
	const rows = Array.from({ length: 60 }, (_, index) => `Step ${index + 1} finished`);
</script>

{#snippet admin(title: string)}
	<PageHeader {title} heading={3} description="Machines that run sessions for this workspace.">
		{#snippet context()}
			<Breadcrumb
				items={[
					{ id: 'admin', label: 'Admin', href: '#admin' },
					{ id: 'page', label: title }
				]}
			/>
		{/snippet}
		{#snippet actions()}<Button size="sm" variant="primary">Pair a server</Button>{/snippet}
	</PageHeader>
{/snippet}

{#snippet members()}
	<PageHeader
		title="Members"
		heading={3}
		description="People who can open sessions in this workspace."
	>
		{#snippet actions()}
			<Button size="sm">Export</Button>
			<Button size="sm" variant="primary">Invite members</Button>
		{/snippet}
	</PageHeader>
{/snippet}

{#snippet crowded(
	title: string,
	buttons: { label: string; primary?: boolean }[],
	options: { variant?: PageHeaderVariant; status?: Snippet; start?: Snippet } = {}
)}
	<PageHeader
		{title}
		heading={3}
		{...options}
		description="People who can open sessions in this workspace."
	>
		{#snippet actions()}
			{#each buttons as button (button.label)}
				<Button size="sm" variant={button.primary ? 'primary' : undefined}>{button.label}</Button>
			{/each}
		{/snippet}
	</PageHeader>
{/snippet}

{#snippet trigger()}<Sidebar.Trigger />{/snippet}

{#snippet running()}<StatusBadge status="progress">Running</StatusBadge>{/snippet}

{#snippet session(title: string, sticky = false)}
	<PageHeader {title} heading={3} variant="inline" {sticky} status={running}>
		{#snippet start()}<Sidebar.Trigger />{/snippet}
		{#snippet context()}
			<Breadcrumb
				items={[
					{ id: 'project', label: 'palta-ui', href: '#palta-ui' },
					{ id: 'session', label: title }
				]}
			/>
		{/snippet}
		{#snippet description()}<Breadcrumb label="Lineage" items={lineage} />{/snippet}
		{#snippet actions()}
			<ButtonGroup size="sm" aria-label="Session">
				<Button icon={iconGit}>Fork</Button>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button {...props} icon={iconMore} aria-label="More actions" />
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						<DropdownMenu.Item>Rename</DropdownMenu.Item>
						<DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</ButtonGroup>
			<Button size="sm">Stop</Button>
		{/snippet}
	</PageHeader>
{/snippet}

<ComponentPage name="PageHeader" doc="page-header">
	<Example title="Admin page">
		<div class="frame">
			{@render admin('Servers')}
			<Table.Root aria-label="Servers">
				<Table.Header>
					<Table.Row>
						<Table.Head>Name</Table.Head>
						<Table.Head>Region</Table.Head>
						<Table.Head align="end">Sessions</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each servers as server (server.name)}
						<Table.Row>
							<Table.Cell>{server.name}</Table.Cell>
							<Table.Cell>{server.region}</Table.Cell>
							<Table.Cell align="end">{server.sessions}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>

	<Example title="Without a trail">
		<div class="frame">{@render members()}</div>
	</Example>

	<Example title="Session">
		<div class="frame">{@render session('Fix the tooltip gap')}</div>
	</Example>

	<Example title="Long title" align="start">
		<div class="column">
			{#each [720, 528, 500] as width (width)}
				<div class="sized">
					<p class="caption">{width}px</p>
					<div class="frame" style:inline-size={`${width}px`}>{@render admin(longTitle)}</div>
					<div class="frame" style:inline-size={`${width}px`}>{@render session(longTitle)}</div>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Sticky" align="start">
		<!-- A tab stop, so the keyboard can scroll it. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="frame scroller" role="region" aria-label="Session log" tabindex="0">
			{@render session('Fix the tooltip gap', true)}
			{#each rows as row (row)}<p class="row">{row}</p>{/each}
		</div>
	</Example>

	<Example title="Phone">
		<div class="frame phone">
			{@render admin('Servers')}
			{@render members()}
			{@render session('Fix the tooltip gap')}
		</div>
	</Example>

	<Example title="Right to left" align="start">
		<Config dir="rtl">
			<div class="column" dir="rtl">
				<div class="frame">
					{@render admin('Servers')}
					{@render session('Fix the tooltip gap')}
				</div>
				<div class="frame phone">
					{@render admin('Servers')}
					{@render session('Fix the tooltip gap')}
				</div>
			</div>
		</Config>
	</Example>

	<Example title="Beside a sidebar">
		<div class="frame app">
			<Sidebar.Root shortcut={false}>
				<Sidebar.Panel label="Projects">
					<Sidebar.Header>
						<Sidebar.Menu>
							<Sidebar.Item>
								<Sidebar.Button href="#overview" icon={iconHome}>Overview</Sidebar.Button>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Header>
				</Sidebar.Panel>
				<Sidebar.Inset>
					{@render session('Fix the tooltip gap')}
					{#each rows.slice(0, 6) as row (row)}<p class="row">{row}</p>{/each}
				</Sidebar.Inset>
			</Sidebar.Root>
		</div>
	</Example>

	<Example title="Narrow without a trail">
		<div class="frame phone">
			{@render crowded('Members', [{ label: 'Invite', primary: true }])}
			{@render crowded('Members', crowdedActions)}
			{@render crowded(longTitle, [{ label: 'Stop' }], {
				variant: 'inline',
				status: running,
				start: trigger
			})}
			{@render crowded(longTitle, crowdedActions, {
				variant: 'inline',
				status: running,
				start: trigger
			})}
		</div>
	</Example>
</ComponentPage>

<style>
	.frame {
		inline-size: 100%;
		max-inline-size: 100%;
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.sized {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
	}

	.caption {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	.scroller {
		block-size: 400px;
		overflow: auto;
	}

	.row {
		margin: 0;
		padding-block: var(--palta-space-2);
		padding-inline: var(--palta-space-5);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.phone {
		inline-size: 390px;
	}

	/* A narrower panel leaves the inset 32rem wide at a 1280px window, so the header is wide. */
	.app {
		--palta-measure-sidebar: 14rem;

		block-size: 480px;
		overflow: hidden;
	}

	.app :global(.palta-sidebar-root) {
		block-size: 100%;
	}
</style>
