<script lang="ts">
	import type { Snippet } from 'svelte';
	import {
		Breadcrumb,
		Button,
		ButtonGroup,
		Config,
		CopyButton,
		DropdownMenu,
		HoverCard,
		NavTabs,
		PageHeader,
		Prose,
		Sidebar,
		StatusBadge,
		Table,
		type BreadcrumbItem,
		type NavTabsItem,
		type PageHeaderVariant
	} from '#lib';
	import { iconGit, iconHome, iconMore, iconQuestion } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import { route } from '../route.js';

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

	const settingsTabs: NavTabsItem[] = [
		{ href: '#general', label: 'General' },
		{ href: '#api-keys', label: 'API keys' },
		{ href: '#webhooks', label: 'Webhooks' }
	];
	const runTrail: BreadcrumbItem[] = [
		{ id: 'pipelines', label: 'Pipelines', href: '#pipelines' },
		{ id: 'pipeline', label: 'nightly-export', href: '#nightly-export' },
		{ id: 'run', label: 'Build and publish' }
	];
	const runTabs: NavTabsItem[] = [
		{ href: '#log', label: 'Log' },
		{ href: '#requests', label: 'Requests' },
		{ href: '#artifacts', label: 'Artifacts' },
		{ href: '#input', label: 'Input and result' }
	];
	const general = ['Name: Release engineering', 'Default region: eu-west', 'Time zone: UTC'];
	const runLog = [
		'09:41:02 Pulled the runner image',
		'09:41:40 Build started',
		'09:43:16 Exit status 1'
	];
	const settingsPages: Record<string, { description?: string; action?: string; rows: string[] }> = {
		'#general': { rows: general },
		'#api-keys': {
			description:
				'Keys let scripts and the CLI call the API as you. A key can be limited to some projects and can expire.',
			action: 'New key',
			rows: ['deploy-bot, expires in 6 days', 'ci-reader, never expires']
		},
		'#webhooks': {
			description: 'Each webhook gets a POST when a run finishes or fails.',
			action: 'New webhook',
			rows: [
				'hooks.example.com/runs, failing since 09:12',
				'ci.example.com/notify',
				'chat.example.com/builds'
			]
		}
	};

	let widePage = $state('#general');
	let phonePage = $state('#general');
</script>

{#snippet admin(title: string, more: string[] = [])}
	<PageHeader {title} heading={3} description="Machines that run sessions for this workspace.">
		{#snippet context()}
			<Breadcrumb
				items={[
					{ id: 'admin', label: 'Admin', href: '#admin' },
					{ id: 'page', label: title }
				]}
			/>
		{/snippet}
		{#snippet actions()}
			{#each more as label (label)}<Button size="sm">{label}</Button>{/each}
			<Button size="sm" variant="primary">Pair a server</Button>
		{/snippet}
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

{#snippet content(rows: string[])}
	<div class="content">
		{#each rows as row (row)}<p>{row}</p>{/each}
	</div>
{/snippet}

{#snippet settings()}
	<PageHeader title="Settings" heading={3}>
		{#snippet tabs()}
			<NavTabs label="Settings" items={settingsTabs} current="#general" />
		{/snippet}
	</PageHeader>
	{@render content(general)}
{/snippet}

{#snippet helpCard(label: string, subject: string, text: string, href?: string)}
	<HoverCard.Root>
		<HoverCard.Trigger>
			{#snippet child({ props })}
				<Button {...props} variant="ghost" size="sm" icon={iconQuestion} aria-label={label} />
			{/snippet}
		</HoverCard.Trigger>
		<HoverCard.Content aria-label={subject}>
			<Prose size="small">
				<p>{text}</p>
				{#if href}<p><a {href}>Read more</a></p>{/if}
			</Prose>
		</HoverCard.Content>
	</HoverCard.Root>
{/snippet}

{#snippet run()}
	<PageHeader title="Build and publish" heading={3}>
		{#snippet context()}<Breadcrumb items={runTrail} />{/snippet}
		{#snippet help()}
			{@render helpCard(
				'About runs',
				'Runs',
				'A run is one execution of a pipeline. Its log, the requests it made and the files it wrote stay for 30 days, then only the result and the exit status are kept.',
				'#runs-help'
			)}
		{/snippet}
		{#snippet caption()}
			7f3c9a12<CopyButton value="7f3c9a12e4b84d1f" label="Copy run ID" />
		{/snippet}
		{#snippet summary()}
			<StatusBadge status="danger" variant="ghost">Failed</StatusBadge>
			after 2 min 14 s: exit status 1.
		{/snippet}
		{#snippet actions()}
			<Button size="sm" variant="primary">Run again</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} size="sm" variant="ghost">More</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item>Cancel</DropdownMenu.Item>
					<DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/snippet}
		{#snippet tabs()}<NavTabs label="Run" items={runTabs} current="#log" />{/snippet}
	</PageHeader>
	{@render content(runLog)}
{/snippet}

{#snippet switching(current: string, show: (href: string) => void)}
	{#snippet newItem()}<Button size="sm">{settingsPages[current].action}</Button>{/snippet}
	{#snippet workspaceId()}
		ws-4f2a19c0<CopyButton value="ws-4f2a19c0e1b7" label="Copy workspace ID" />
	{/snippet}
	<PageHeader
		title="Settings"
		heading={3}
		description={settingsPages[current].description}
		caption={current === '#general' ? workspaceId : undefined}
		actions={settingsPages[current].action ? newItem : undefined}
	>
		{#snippet help()}
			{@render helpCard(
				'About settings',
				'Settings',
				'Settings apply to everyone in this workspace. Each change takes effect at once and shows in the audit log.'
			)}
		{/snippet}
		{#snippet summary()}
			{#if current === '#api-keys'}
				2 keys, 1 expires this week.
			{:else if current === '#webhooks'}
				<StatusBadge status="warning" variant="ghost">1 failing</StatusBadge> of 3 webhooks.
			{/if}
		{/snippet}
		{#snippet tabs()}
			<NavTabs label="Settings" items={settingsTabs} {current} onclick={route(show)} />
		{/snippet}
	</PageHeader>
	{@render content(settingsPages[current].rows)}
{/snippet}

<ComponentPage name="PageHeader" doc="page-header">
	<Example title="Admin page">
		<div class="frame" data-ring>
			{@render admin('Servers')}
			<Table.Root aria-label="Servers" variant="plain">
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
		<div class="frame" data-ring>{@render members()}</div>
	</Example>

	<Example title="Session">
		<div class="frame" data-ring>{@render session('Fix the tooltip gap')}</div>
	</Example>

	<Example title="Long title">
		<div class="column">
			{#each [720, 528, 500] as width (width)}
				<div class="sized">
					<p class="caption">{width}px</p>
					<div class="frame" data-ring style:inline-size={`${width}px`}>
						{@render admin(longTitle)}
					</div>
					<div class="frame" data-ring style:inline-size={`${width}px`}>
						{@render session(longTitle)}
					</div>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Sticky">
		<!-- A tab stop, so the keyboard can scroll it. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="frame scroller" data-ring role="region" aria-label="Session log" tabindex="0">
			{@render session('Fix the tooltip gap', true)}
			{#each rows as row (row)}<p class="row">{row}</p>{/each}
		</div>
	</Example>

	<Example title="Phone">
		<div class="frame phone" data-ring>
			{@render admin('Servers', ['Export', 'Drain all', 'Restart all'])}
			{@render members()}
			{@render session('Fix the tooltip gap')}
		</div>
	</Example>

	<Example title="Right to left">
		<Config dir="rtl">
			<div class="column" dir="rtl">
				<div class="frame" data-ring>
					{@render admin('Servers')}
					{@render session('Fix the tooltip gap')}
				</div>
				<div class="frame phone" data-ring>
					{@render admin('Servers')}
					{@render session('Fix the tooltip gap')}
				</div>
			</div>
		</Config>
	</Example>

	<Example title="Beside a sidebar">
		<div class="frame app" data-ring="sheet">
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
		<div class="frame phone" data-ring>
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

	<Example title="Title only">
		<div class="frame" data-ring><PageHeader title="Usage" heading={3} /></div>
	</Example>

	<Example title="With tabs">
		<div class="frame" data-ring>{@render settings()}</div>
	</Example>

	<Example title="Object page">
		<div class="frame" data-ring>{@render run()}</div>
	</Example>

	<Example title="Switching tabs">
		<div class="column">
			<div class="frame" data-ring>{@render switching(widePage, (href) => (widePage = href))}</div>
			<div class="frame phone" data-ring>
				{@render switching(phonePage, (href) => (phonePage = href))}
			</div>
		</div>
	</Example>

	<Example title="Phone, with tabs">
		<div class="frame phone" data-ring>
			{@render settings()}
			{@render run()}
		</div>
	</Example>
</ComponentPage>

<style>
	.frame {
		inline-size: 100%;
		max-inline-size: 100%;
		background-color: var(--palta-color-surface-canvas);
	}

	.frame[data-ring]:not([data-ring='sheet']) {
		border-radius: var(--palta-radius-lg);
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

	/* The page under a header with tabs, 16px under the rule, its text on the header's text edge. */
	.content {
		container-type: inline-size;
		display: grid;
		gap: var(--palta-space-2);
		padding-block: var(--palta-space-4);
	}

	.content > p {
		margin: 0;
		padding-inline: var(--palta-page-header-inset, var(--palta-space-5));
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	@container (inline-size < 32rem) {
		.content > p {
			padding-inline: var(--palta-space-4);
		}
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
