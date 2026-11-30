<script lang="ts">
	import {
		Avatar,
		Badge,
		Button,
		CountBadge,
		CountDot,
		DropdownMenu,
		EmptyState,
		Icon,
		Kbd,
		ListRowContent,
		Sidebar,
		type BadgeTone
	} from '#lib';
	import {
		iconBackup,
		iconCalendar,
		iconCompose,
		iconFilter,
		iconHistory,
		iconHome,
		iconLibrary,
		iconList,
		iconMembers,
		iconPin,
		iconRuns,
		iconServer,
		iconStatusDanger,
		iconStatusSuccess,
		iconStatusWarning,
		iconStorage,
		iconUnpin,
		iconUpdown
	} from '#lib/icons/index.js';
	import type { IconData } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	type Status = 'running' | 'approval' | 'failed' | 'done';

	interface Run {
		id: string;
		label: string;
		status: Status;
		when: string;
		group: string | null;
		pinned: boolean;
	}

	interface View {
		open: boolean;
		sheetOpen: boolean;
		active: string;
		attention: boolean;
	}

	const statuses: Record<Status, { icon: IconData; tone?: BadgeTone; name: string }> = {
		running: { icon: iconRuns, tone: 'info', name: 'Running' },
		approval: { icon: iconStatusWarning, tone: 'warning', name: 'Approval' },
		failed: { icon: iconStatusDanger, tone: 'danger', name: 'Failed' },
		done: { icon: iconStatusSuccess, name: 'Done' }
	};

	const groups = $state([
		{ id: 'storefront', open: true },
		{ id: 'billing-api', open: true },
		{ id: 'edge-cache', open: true }
	]);

	const runs: Run[] = $state([
		{
			id: 'r1',
			label: 'Deploy 4f2a1c to production',
			status: 'running',
			when: '2m',
			group: 'storefront',
			pinned: false
		},
		{
			id: 'r2',
			label: 'Roll back the checkout service on web-03',
			status: 'approval',
			when: '14m',
			group: 'storefront',
			pinned: false
		},
		{
			id: 'r3',
			label: 'Restore snapshot nightly-0612 to db-02',
			status: 'done',
			when: '1h',
			group: 'storefront',
			pinned: true
		},
		{
			id: 'r4',
			label: 'Rotate TLS certificates on the public load balancers',
			status: 'done',
			when: '3h',
			group: 'storefront',
			pinned: false
		},
		{
			id: 'r5',
			label: 'Migrate the invoices table to the new storage pool',
			status: 'failed',
			when: '25m',
			group: 'billing-api',
			pinned: false
		},
		{
			id: 'r6',
			label: 'Scale the worker group to 6 hosts',
			status: 'approval',
			when: '5m',
			group: 'billing-api',
			pinned: false
		},
		{
			id: 'r7',
			label: 'Deploy 9b7e01 to staging',
			status: 'done',
			when: '2h',
			group: 'billing-api',
			pinned: false
		},
		{
			id: 'r8',
			label: 'Patch the kernel on build-01',
			status: 'running',
			when: '8m',
			group: null,
			pinned: false
		},
		{
			id: 'r9',
			label: 'Weekly snapshot of the shared volumes',
			status: 'done',
			when: '1d',
			group: null,
			pinned: false
		}
	]);

	let created = 0;
	function create(group: string) {
		created++;
		runs.unshift({
			id: `new-${created}`,
			label: `Deploy build ${created} to staging`,
			status: 'running',
			when: 'now',
			group,
			pinned: false
		});
	}

	const views: View[] = $state([
		{ open: true, sheetOpen: false, active: 'r1', attention: false },
		{ open: false, sheetOpen: false, active: 'r5', attention: false },
		{ open: true, sheetOpen: false, active: 'r2', attention: false }
	]);

	interface Page {
		id: string;
		label: string;
		icon: IconData;
		badge: string | null;
	}

	const consolePages = {
		top: [{ id: 'overview', label: 'Overview', icon: iconHome, badge: '4' }],
		jobs: [
			{ id: 'queue', label: 'Queue', icon: iconList, badge: null },
			{ id: 'runs', label: 'Runs', icon: iconRuns, badge: '3' },
			{ id: 'schedules', label: 'Schedules', icon: iconCalendar, badge: null }
		],
		storage: [
			{ id: 'backups', label: 'Backups', icon: iconBackup, badge: '2 failed' },
			{ id: 'volumes', label: 'Volumes', icon: iconStorage, badge: null }
		],
		admin: [
			{ id: 'hosts', label: 'Hosts', icon: iconServer, badge: '1 down' },
			{ id: 'users', label: 'Users', icon: iconMembers, badge: null },
			{ id: 'activity', label: 'Activity', icon: iconHistory, badge: null }
		],
		footer: [{ id: 'docs', label: 'Docs', icon: iconLibrary, badge: null }]
	} satisfies Record<string, Page[]>;

	const titles: Record<string, string> = {
		account: 'Account',
		keys: 'API keys',
		...Object.fromEntries(
			Object.values(consolePages)
				.flat()
				.map((item) => [item.id, item.label])
		)
	};

	const consoleView = $state({
		open: true,
		sheetOpen: false,
		active: 'overview',
		storageOpen: false,
		adminOpen: true
	});

	const needsAttention = (item: Run) => item.status === 'approval' || item.status === 'failed';
	const attentionCount = $derived(runs.filter(needsAttention).length);
	const find = (id: string) => runs.find((item) => item.id === id);
</script>

{#snippet row(view: View, item: Run)}
	{const status = $derived(statuses[item.status])}
	<Sidebar.Item>
		<Sidebar.Button
			href={`#run-${item.id}`}
			active={view.active === item.id}
			onclick={() => (view.active = item.id)}
		>
			{#snippet icon()}
				<Icon icon={status.icon} class={`status-${item.status}`} />
			{/snippet}
			{item.label}
			{#snippet badge()}
				{#if status.tone}
					<Badge tone={status.tone}>{status.name}</Badge>
				{:else}
					{item.when}
				{/if}
			{/snippet}
		</Sidebar.Button>
		<Sidebar.Action>
			<Button
				size="sm"
				variant="ghost"
				icon={item.pinned ? iconUnpin : iconPin}
				aria-label={`${item.pinned ? 'Unpin' : 'Pin'} ${item.label}`}
				onclick={() => (item.pinned = !item.pinned)}
			/>
		</Sidebar.Action>
	</Sidebar.Item>
{/snippet}

{#snippet rows(view: View, items: Run[])}
	<Sidebar.Menu>
		{#each items as item (item.id)}
			{@render row(view, item)}
		{/each}
	</Sidebar.Menu>
{/snippet}

{#snippet shell(view: View, options: { shortcut?: false; breakpoint?: string; hint?: boolean })}
	{const shown = $derived(runs.filter((item) => !view.attention || needsAttention(item)))}
	{const pinned = $derived(shown.filter((item) => item.pinned))}
	{const ungrouped = $derived(shown.filter((item) => !item.pinned && item.group === null))}
	<Sidebar.Root
		bind:open={() => view.open, (value) => (view.open = value)}
		bind:sheetOpen={() => view.sheetOpen, (value) => (view.sheetOpen = value)}
		shortcut={options.shortcut}
		breakpoint={options.breakpoint}
	>
		<Sidebar.Panel label="Deployments">
			<Sidebar.Header>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#overview" onclick={() => (view.active = 'overview')}>
							{#snippet icon()}
								<span class="mark" aria-hidden="true">H</span>
							{/snippet}
							Harbor ops
						</Sidebar.Button>
					</Sidebar.Item>
					<Sidebar.Item>
						<Sidebar.Button
							icon={iconFilter}
							active={view.attention}
							aria-pressed={view.attention}
							onclick={() => (view.attention = !view.attention)}
						>
							Needs attention
							{#snippet badge()}{attentionCount}{/snippet}
						</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Header>

			<Sidebar.Content>
				{#if shown.length === 0}
					<EmptyState size="sm" title="Nothing needs attention" />
				{/if}
				{#if pinned.length > 0}
					<Sidebar.Group label="Pinned">
						{@render rows(view, pinned)}
					</Sidebar.Group>
				{/if}
				{#each groups as group (group.id)}
					{const items = $derived(shown.filter((item) => !item.pinned && item.group === group.id))}
					{#if items.length > 0 || !view.attention}
						<Sidebar.Group label={group.id} collapsible bind:open={group.open}>
							{#snippet action()}
								<Button
									size="sm"
									variant="ghost"
									icon={iconCompose}
									aria-label={`New deployment in ${group.id}`}
									onclick={() => create(group.id)}
								/>
							{/snippet}
							{#if items.length > 0}
								{@render rows(view, items)}
							{:else}
								<EmptyState size="sm" title="No deployments yet" />
							{/if}
						</Sidebar.Group>
					{/if}
				{/each}
				{#if ungrouped.length > 0}
					<Sidebar.Group label="Ungrouped">
						{@render rows(view, ungrouped)}
					</Sidebar.Group>
				{/if}
			</Sidebar.Content>

			<Sidebar.Footer>
				<Sidebar.Menu>
					<Sidebar.Item>
						<Sidebar.Button href="#account" onclick={() => (view.active = 'account')}>
							{#snippet icon()}
								<span class="avatar" aria-hidden="true">AP</span>
							{/snippet}
							Ada Park
						</Sidebar.Button>
					</Sidebar.Item>
				</Sidebar.Menu>
			</Sidebar.Footer>
		</Sidebar.Panel>

		<Sidebar.Inset>
			{const current = $derived(find(view.active))}
			<div class="bar">
				<Sidebar.Trigger />
				<h3>{current?.label ?? (view.active === 'account' ? 'Ada Park' : 'Overview')}</h3>
			</div>
			<div class="page">
				{#if current}
					<dl>
						<dt>Status</dt>
						<dd>{statuses[current.status].name}</dd>
						<dt>Group</dt>
						<dd>{current.group ?? 'Ungrouped'}</dd>
						<dt>Started</dt>
						<dd>{current.when === 'now' ? 'Just now' : `${current.when} ago`}</dd>
					</dl>
				{/if}
				{#if options.hint}
					<p class="hint">
						<Kbd>Ctrl</Kbd>
						<Kbd>B</Kbd> or <Kbd>Cmd</Kbd>
						<Kbd>B</Kbd> collapses and expands the sidebar.
					</p>
				{/if}
			</div>
		</Sidebar.Inset>
	</Sidebar.Root>
{/snippet}

{#snippet consoleRows(items: Page[])}
	<Sidebar.Menu>
		{#each items as item (item.id)}
			{#snippet count()}{item.badge}{/snippet}
			<Sidebar.Item>
				<Sidebar.Button
					href={`#${item.id}`}
					icon={item.icon}
					active={consoleView.active === item.id}
					badge={item.badge ? count : undefined}
					onclick={() => (consoleView.active = item.id)}
				>
					{item.label}
				</Sidebar.Button>
			</Sidebar.Item>
		{/each}
	</Sidebar.Menu>
{/snippet}

<ComponentPage name="Sidebar">
	<Example title="App shell">
		<div class="frame" data-ring="sheet">
			{@render shell(views[0], { hint: true })}
		</div>
	</Example>

	<Example title="Collapsed to icons">
		<div class="frame" data-ring="sheet">
			{@render shell(views[1], { shortcut: false })}
		</div>
	</Example>

	<Example title="Sheet on a narrow screen">
		<div class="frame narrow" data-ring>
			{@render shell(views[2], { shortcut: false, breakpoint: '9999px' })}
		</div>
	</Example>

	<Example title="Console shell">
		<div class="frame console" data-ring="sheet">
			<Sidebar.Root
				bind:open={consoleView.open}
				bind:sheetOpen={consoleView.sheetOpen}
				shortcut={false}
			>
				<Sidebar.SkipLink />
				<Sidebar.Panel>
					<Sidebar.Header>
						<Sidebar.Menu>
							<Sidebar.Item>
								<Sidebar.Button href="#overview" onclick={() => (consoleView.active = 'overview')}>
									{#snippet icon()}
										<span class="mark" aria-hidden="true">R</span>
									{/snippet}
									Relay ops
								</Sidebar.Button>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Header>

					<Sidebar.Content>
						{@render consoleRows(consolePages.top)}
						<Sidebar.Group label="Jobs">
							{@render consoleRows(consolePages.jobs)}
						</Sidebar.Group>
						<Sidebar.Group label="Storage" collapsible bind:open={consoleView.storageOpen}>
							{#snippet badge()}
								<CountBadge count={2} tone="danger" />
								<span class="visually-hidden">2 backups failed</span>
							{/snippet}
							{@render consoleRows(consolePages.storage)}
						</Sidebar.Group>
						<Sidebar.Group label="Admin" collapsible bind:open={consoleView.adminOpen}>
							{#snippet badge()}
								<CountDot tone="danger" />
								<span class="visually-hidden">1 host down</span>
							{/snippet}
							{@render consoleRows(consolePages.admin)}
						</Sidebar.Group>
					</Sidebar.Content>

					<Sidebar.Footer>
						{@render consoleRows(consolePages.footer)}
						<Sidebar.Menu>
							<Sidebar.Item>
								<DropdownMenu.Root>
									<DropdownMenu.Trigger>
										{#snippet child({ props })}
											<Sidebar.Button {...props} tooltip="Ada Park">
												{#snippet icon()}
													<Avatar name="Ada Park" size="xs" decorative />
												{/snippet}
												<ListRowContent size="sm" title="Ada Park" description="Admin" />
												{#snippet badge()}<Icon icon={iconUpdown} />{/snippet}
											</Sidebar.Button>
										{/snippet}
									</DropdownMenu.Trigger>
									<DropdownMenu.Content side="top" align="start">
										<DropdownMenu.Item onSelect={() => (consoleView.active = 'account')}>
											Account
										</DropdownMenu.Item>
										<DropdownMenu.Item onSelect={() => (consoleView.active = 'keys')}>
											API keys
										</DropdownMenu.Item>
										<DropdownMenu.Separator />
										<DropdownMenu.Item onSelect={() => (consoleView.active = 'overview')}>
											Sign out
										</DropdownMenu.Item>
									</DropdownMenu.Content>
								</DropdownMenu.Root>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Footer>
				</Sidebar.Panel>

				<Sidebar.Inset>
					<div class="bar">
						<Sidebar.Trigger />
						<h3>{titles[consoleView.active]}</h3>
					</div>
					<main class="page">
						<p class="lead">2 backups failed overnight and db-02 has not answered since 03:10.</p>
						<ul class="links">
							<li><a href="#backups">Open the failed backups</a></li>
							<li><a href="#hosts">Check db-02</a></li>
						</ul>
					</main>
				</Sidebar.Inset>
			</Sidebar.Root>
		</div>
	</Example>
</ComponentPage>

<style>
	.frame {
		inline-size: 100%;
		block-size: 36rem;
		overflow: hidden;
	}

	/* With Storage closed and Admin open, the rows run 8px past the end of the content. */
	.frame.console {
		block-size: 33.25rem;
	}

	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.lead {
		margin: 0;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.links {
		display: grid;
		gap: var(--palta-space-2);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.links a {
		color: var(--palta-color-content-primary);
	}

	/* In the sheet layout the inset draws no edge, so this frame keeps the window's ring. */
	.frame.narrow {
		inline-size: 390px;
		max-inline-size: 100%;
		margin-inline: auto;
		border-radius: var(--palta-radius-lg);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.frame :global(.palta-sidebar-root) {
		block-size: 100%;
	}

	.mark,
	.avatar {
		display: grid;
		flex: none;
		place-items: center;
		inline-size: var(--palta-space-5);
		block-size: var(--palta-space-5);
		/* Wider than an icon: the negative margin keeps it on the icons' center line. */
		margin-inline: -2px;
		font-size: var(--palta-text-caption);
		line-height: 1;
		font-weight: var(--palta-weight-strong);
	}

	.mark {
		border-radius: var(--palta-radius-sm);
		background-color: var(--palta-color-control-fill-hover);
		box-shadow: var(--palta-shadow-raised);
		color: var(--palta-color-content-primary);
	}

	.avatar {
		border-radius: var(--palta-radius-full);
		background-color: var(--palta-color-state-selected);
		color: var(--palta-color-content-primary);
		font-size: 10px;
	}

	.frame :global(.status-running) {
		color: var(--palta-color-status-info);
	}

	.frame :global(.status-approval) {
		color: var(--palta-color-status-warning);
	}

	.frame :global(.status-failed) {
		color: var(--palta-color-status-danger);
	}

	.frame :global(.status-done) {
		color: var(--palta-color-status-success);
	}

	/* Centers on the header's first row, as a page header's first line does. */
	.bar {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		min-inline-size: 0;
		min-block-size: calc(var(--palta-control-md) + 2 * var(--palta-space-4));
		padding: var(--palta-space-4) var(--palta-space-2);
	}

	h3 {
		min-inline-size: 0;
		margin: 0;
		overflow: hidden;
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-medium);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.page {
		display: grid;
		gap: var(--palta-space-6);
		padding: var(--palta-space-2) var(--palta-space-4);
	}

	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: var(--palta-space-2) var(--palta-space-6);
		margin: 0;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	dt {
		color: var(--palta-color-content-tertiary);
	}

	dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}

	.hint {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
