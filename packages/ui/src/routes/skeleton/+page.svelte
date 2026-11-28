<script lang="ts">
	import { Icon, Sidebar, Skeleton, StatusBadge, Switch, Table, Tree } from '#lib';
	import type { BadgeTone, SkeletonShape } from '#lib';
	import {
		iconEntry,
		iconFiles,
		iconRuns,
		iconScript,
		iconStatusDanger,
		iconStatusSuccess,
		iconStatusWarning,
		type IconData
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const loaded = $state({ sessions: false, files: false, hosts: false });

	type Status = 'running' | 'waiting' | 'failed' | 'done';

	const statusIcons: Record<Status, IconData> = {
		running: iconRuns,
		waiting: iconStatusWarning,
		failed: iconStatusDanger,
		done: iconStatusSuccess
	};

	const sessions: { id: string; label: string; status: Status; when: string }[] = [
		{ id: 's1', label: 'Fix the flaky upload test', status: 'running', when: '2m' },
		{ id: 's2', label: 'Draft the release notes for 2.4', status: 'waiting', when: '9m' },
		{ id: 's3', label: 'Review the invoice export query', status: 'done', when: '1h' },
		{ id: 's4', label: 'Rename the config keys', status: 'done', when: '3h' },
		{ id: 's5', label: 'Profile the search endpoint', status: 'failed', when: '5h' },
		{ id: 's6', label: 'Update the lockfile and rebuild', status: 'done', when: '1d' }
	];
	const sessionWidths = ['56%', '76%', '70%', '50%', '62%', '72%'];

	interface FileEntry {
		path: string;
		name: string;
		children?: FileEntry[];
	}

	const files: FileEntry[] = [
		{ path: 'assets', name: 'assets', children: [] },
		{ path: 'docs', name: 'docs', children: [] },
		{
			path: 'src',
			name: 'src',
			children: [
				{ path: 'src/lib', name: 'lib', children: [] },
				{ path: 'src/routes', name: 'routes', children: [] },
				{ path: 'src/app.html', name: 'app.html' },
				{ path: 'src/main.ts', name: 'main.ts' }
			]
		},
		{ path: 'README.md', name: 'README.md' },
		{ path: 'package.json', name: 'package.json' }
	];
	const fileRows = [
		{ depth: 0, width: '2.5rem' },
		{ depth: 0, width: '2rem' },
		{ depth: 0, width: '1.5rem' },
		{ depth: 1, width: '1.5rem' },
		{ depth: 1, width: '2.5rem' },
		{ depth: 1, width: '3.5rem' },
		{ depth: 1, width: '3rem' },
		{ depth: 0, width: '4.5rem' },
		{ depth: 0, width: '5rem' }
	];

	const fileIcon = (entry: FileEntry) =>
		entry.children ? iconFiles : entry.name.endsWith('.ts') ? iconScript : iconEntry;

	const hostStatuses: Record<'running' | 'degraded' | 'stopped', [BadgeTone, string]> = {
		running: ['success', 'Running'],
		degraded: ['warning', 'Degraded'],
		stopped: ['neutral', 'Stopped']
	};

	const hosts = [
		{ name: 'web-01', region: 'eu-west', status: 'running', size: 40 },
		{ name: 'web-02', region: 'eu-west', status: 'running', size: 40 },
		{ name: 'db-primary', region: 'us-east', status: 'degraded', size: 512 },
		{ name: 'worker-03', region: 'ap-south', status: 'stopped', size: 120 },
		{ name: 'backup-01', region: 'us-east', status: 'running', size: 2048 }
	] as const;
	const hostWidths = ['3.5rem', '3.5rem', '4.5rem', '5rem', '4.5rem'];

	const shapes: [SkeletonShape, number][] = [
		['text', 1],
		['text', 3],
		['block', 1],
		['circle', 1]
	];
</script>

{#snippet toggle(key: keyof typeof loaded)}
	<label class="toggle">
		<Switch size="sm" bind:checked={loaded[key]} />
		Loaded
	</label>
{/snippet}

{#snippet fileItem(entry: FileEntry)}
	<Tree.Item value={entry.path} label={entry.name} hasChildren={entry.children !== undefined}>
		{#snippet row()}
			<Icon icon={fileIcon(entry)} />
			<span class="palta-tree-label">{entry.name}</span>
		{/snippet}
		{#snippet items()}
			{#each entry.children ?? [] as child (child.path)}
				{@render fileItem(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

{#snippet hostsHeader()}
	<Table.Header>
		<Table.Row>
			<Table.Head class="name-column">Name</Table.Head>
			<Table.Head class="region-column">Region</Table.Head>
			<Table.Head class="status-column">Status</Table.Head>
			<Table.Head align="end">Size</Table.Head>
		</Table.Row>
	</Table.Header>
{/snippet}

<ComponentPage name="Skeleton" imports={['Skeleton']}>
	<Example title="Session list in a sidebar">
		<div class="column">
			{@render toggle('sessions')}
			<div class="frame" data-ring>
				<Sidebar.Root breakpoint="0px" shortcut={false}>
					<Sidebar.Panel label="Sessions">
						<Sidebar.Content>
							<Sidebar.Group label="Recent" aria-busy={!loaded.sessions}>
								{#if loaded.sessions}
									<Sidebar.Menu>
										{#each sessions as session (session.id)}
											<Sidebar.Item>
												<Sidebar.Button href={`#${session.id}`}>
													{#snippet icon()}
														<Icon
															icon={statusIcons[session.status]}
															class={`status-${session.status}`}
														/>
													{/snippet}
													{session.label}
													{#snippet badge()}{session.when}{/snippet}
												</Sidebar.Button>
											</Sidebar.Item>
										{/each}
									</Sidebar.Menu>
								{:else}
									<Skeleton.Root label="Loading sessions" class="rows">
										{#each sessionWidths as width, index (index)}
											<div class="session">
												<Skeleton.Item shape="circle" />
												<Skeleton.Item style={`inline-size: ${width}`} />
												<Skeleton.Item class="when" />
											</div>
										{/each}
									</Skeleton.Root>
								{/if}
							</Sidebar.Group>
						</Sidebar.Content>
					</Sidebar.Panel>
					<Sidebar.Inset>
						<p class="inset">Pick a session to open its transcript.</p>
					</Sidebar.Inset>
				</Sidebar.Root>
			</div>
		</div>
	</Example>

	<Example title="File tree">
		<div class="column">
			{@render toggle('files')}
			<div class="panel" aria-busy={!loaded.files}>
				{#if loaded.files}
					<Tree.Root label="Files" expanded={['src']}>
						{#each files as entry (entry.path)}
							{@render fileItem(entry)}
						{/each}
					</Tree.Root>
				{:else}
					<Skeleton.Root label="Loading files" class="rows">
						{#each fileRows as file, index (index)}
							<div class="file" style:--depth={file.depth}>
								<Skeleton.Item shape="block" class="file-icon" />
								<Skeleton.Item style={`inline-size: ${file.width}`} />
							</div>
						{/each}
					</Skeleton.Root>
				{/if}
			</div>
		</div>
	</Example>

	<Example title="Table">
		<div class="column" aria-busy={!loaded.hosts}>
			{@render toggle('hosts')}
			{#if loaded.hosts}
				<Table.Root aria-label="Hosts">
					{@render hostsHeader()}
					<Table.Body>
						{#each hosts as host (host.name)}
							<Table.Row>
								<Table.Cell>{host.name}</Table.Cell>
								<Table.Cell>{host.region}</Table.Cell>
								<Table.Cell>
									<StatusBadge status={hostStatuses[host.status][0]}>
										{hostStatuses[host.status][1]}
									</StatusBadge>
								</Table.Cell>
								<Table.Cell align="end">{host.size.toLocaleString('en-US')} GB</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{:else}
				<Skeleton.Root label="Loading hosts">
					<Table.Root aria-hidden="true">
						{@render hostsHeader()}
						<Table.Body>
							{#each hostWidths as width, index (index)}
								<Table.Row>
									<Table.Cell><Skeleton.Item style={`inline-size: ${width}`} /></Table.Cell>
									<Table.Cell><Skeleton.Item style="inline-size: 3.5rem" /></Table.Cell>
									<Table.Cell><Skeleton.Item style="inline-size: 4.5rem" /></Table.Cell>
									<Table.Cell align="end">
										<Skeleton.Item class="end" style="inline-size: 3rem" />
									</Table.Cell>
								</Table.Row>
							{/each}
						</Table.Body>
					</Table.Root>
				</Skeleton.Root>
			{/if}
		</div>
	</Example>

	<Example title="Transcript">
		<div class="column">
			<Skeleton.Root label="Loading the transcript" class="transcript">
				<Skeleton.Item style="inline-size: 30%" />
				<Skeleton.Item lines={3} />
				<Skeleton.Item lines={2} />
				<Skeleton.Item shape="block" />
			</Skeleton.Root>
		</div>
	</Example>

	<Example title="Shapes">
		<div class="shapes">
			{#each shapes as [shape, lines], index (index)}
				<div class="shape">
					<Skeleton.Root>
						<Skeleton.Item {shape} {lines} />
					</Skeleton.Root>
					<code>{lines > 1 ? `lines={${lines}}` : `shape="${shape}"`}</code>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Reduced motion">
		<div class="column" data-rm>
			<Skeleton.Root class="transcript">
				<Skeleton.Item lines={2} />
			</Skeleton.Root>
			<code>data-rm</code>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.toggle {
		display: inline-flex;
		align-items: center;
		justify-self: start;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.frame {
		block-size: 17rem;
		overflow: hidden;
		border-radius: var(--palta-radius-lg);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.frame :global(.palta-sidebar-root) {
		block-size: 100%;
	}

	.inset {
		margin: 0;
		padding: var(--palta-space-4);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	/* On a phone the page beside the panel is too narrow for the hint. */
	@media (width < 36rem) {
		.inset {
			display: none;
		}
	}

	.frame :global(.status-running) {
		color: var(--palta-color-status-info);
	}

	.frame :global(.status-waiting) {
		color: var(--palta-color-status-warning);
	}

	.frame :global(.status-failed) {
		color: var(--palta-color-status-danger);
	}

	.frame :global(.status-done) {
		color: var(--palta-color-status-success);
	}

	/* The rows stack as the menu and tree rows do, 1px apart. */
	.column :global(.rows) {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	/* A Sidebar.Button: icon, label, and the time at the end. */
	.session {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		min-block-size: var(--palta-control-md);
		padding-inline: var(--palta-space-2);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.session :global(.when) {
		flex: none;
		inline-size: 1.25rem;
		margin-inline-start: auto;
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	.panel {
		inline-size: min(100%, 20rem);
		padding: var(--palta-space-1);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
	}

	/* A Tree row: indent, the chevron column, then the icon and the name. */
	.file {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		min-block-size: var(--palta-row-h);
		padding-inline: calc(
				var(--palta-space-1) + (var(--depth) + 1) * (var(--palta-icon-md) + var(--palta-space-1))
			)
			var(--palta-space-2);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.file :global(.file-icon) {
		flex: none;
		inline-size: var(--palta-icon-md);
		block-size: var(--palta-icon-md);
		border-radius: var(--palta-radius-sm);
	}

	.column :global(.name-column) {
		inline-size: 36%;
	}

	.column :global(.region-column) {
		inline-size: 22%;
	}

	.column :global(.status-column) {
		inline-size: 24%;
	}

	/* A block in an end-aligned cell sits at the end only with an auto start margin. */
	.column :global(.end) {
		margin-inline-start: auto;
	}

	.column :global(.transcript) {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: 100%;
		max-inline-size: 40rem;
	}

	.shapes {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		align-items: start;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.shape {
		display: grid;
		gap: var(--palta-space-2);
		justify-items: start;
	}

	.shape :global(.palta-skeleton) {
		inline-size: 100%;
	}

	code {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	/* Forced colors drop the panel's fill, so it takes an outline. */
	@media (forced-colors: active) {
		.panel {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}
	}
</style>
