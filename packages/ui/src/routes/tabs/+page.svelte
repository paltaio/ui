<script lang="ts">
	import { Badge, Button, Icon, ScrollArea, Tabs } from '#lib';
	import {
		iconActivity,
		iconClose,
		iconConsole,
		iconDownload,
		iconEntry,
		iconFiles,
		iconScript
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let panel = $state('files');
	let section = $state('general');
	let range = $state('week');
	let host = $state('web-01');
	let stage = $state('overview');
	/** The slide duration while slow motion is on: five times the default. */
	let slowDuration: number | undefined = $state();

	function toggleSlow(event: Event & { currentTarget: HTMLInputElement }) {
		const base = getComputedStyle(event.currentTarget).getPropertyValue(
			'--palta-duration-moderate'
		);
		slowDuration = event.currentTarget.checked ? parseFloat(base) * 5 : undefined;
	}

	let column = $state('general');
	const columns = [
		'General',
		'Deployments',
		'Domains',
		'Environment',
		'Snapshots',
		'Logs',
		'Alerts',
		'Access',
		'Billing'
	].map((label) => ({ value: label.toLowerCase(), label }));

	const stages = [
		{ value: 'overview', label: 'Overview' },
		{ value: 'deployments', label: 'Deployments' },
		{ value: 'logs', label: 'Logs' },
		{ value: 'snapshots', label: 'Snapshots' },
		{ value: 'tokens', label: 'Access tokens' },
		{ value: 'hooks', label: 'Webhooks' },
		{ value: 'usage', label: 'Usage' }
	];

	const files = [
		{ name: 'deploy.ts', icon: iconScript },
		{ name: 'routes.ts', icon: iconScript },
		{ name: 'retention.toml', icon: iconEntry },
		{ name: 'README.md', icon: iconEntry }
	];

	const events = [
		{ time: '14:02:11', text: 'Deploy started on web-01' },
		{ time: '14:02:48', text: 'Health check passed on web-01' },
		{ time: '14:03:05', text: 'Snapshot created for db-01' }
	];

	let log = $state([
		'$ tail -f /var/log/deploy.log',
		'14:02:11 pulling image registry.local/web:4.18.2',
		'14:02:30 image pulled, 182 MB',
		'14:02:31 stopping web-01',
		'14:02:44 starting web-01',
		'14:02:48 health check passed'
	]);
	let command = $state('');

	function run(event: SubmitEvent) {
		event.preventDefault();
		if (command.trim() === '') return;
		log.push(`$ ${command}`, `${command.split(' ')[0]}: done`);
		command = '';
	}

	const sections = [
		{
			value: 'general',
			label: 'General',
			rows: [
				['Name', 'storefront'],
				['Region', 'eu-west'],
				['Owner', 'platform']
			]
		},
		{
			value: 'deployments',
			label: 'Deployments',
			rows: [
				['Branch', 'main'],
				['Strategy', 'Rolling, one host at a time'],
				['Health check', '/healthz every 10 s']
			]
		},
		{
			value: 'snapshots',
			label: 'Snapshots',
			rows: [
				['Schedule', 'Daily at 02:00'],
				['Kept', '30 daily, 12 weekly'],
				['Last run', 'Today, 02:00, 4.2 GB']
			]
		},
		{
			value: 'logs',
			label: 'Logs',
			rows: [
				['Retention', '14 days'],
				['Level', 'info'],
				['Forward to', 'logs.internal:5140']
			]
		},
		{
			value: 'access',
			label: 'Access',
			rows: [
				['Members', '6'],
				['Deploy keys', '2'],
				['Two-factor', 'Required']
			]
		}
	];

	const ranges = [
		{ value: 'day', label: 'Day', deployments: 4, failed: 0 },
		{ value: 'week', label: 'Week', deployments: 31, failed: 2 },
		{ value: 'month', label: 'Month', deployments: 118, failed: 5 }
	];

	const hosts = [
		'web-01',
		'web-02',
		'web-03',
		'api-01',
		'api-02',
		'db-01',
		'db-02',
		'cache-01',
		'queue-01',
		'build-01',
		'edge-01',
		'edge-02'
	];
</script>

<ComponentPage name="Tabs">
	<div class="examples">
		<Example title="Panel">
			<div class="panel">
				<Tabs.Root bind:value={panel} class="panel-tabs">
					<div class="panel-header">
						<Tabs.List size="sm" aria-label="Panel">
							<Tabs.Trigger value="files"><Icon icon={iconFiles} />Files</Tabs.Trigger>
							<Tabs.Trigger value="terminal">
								<Icon icon={iconConsole} />Terminal<span class="dot"
									><span class="hidden-text">running</span></span
								>
							</Tabs.Trigger>
							<Tabs.Trigger value="inspector">
								<Icon icon={iconActivity} />Inspector
								<Badge>{events.length}<span class="hidden-text"> events</span></Badge>
							</Tabs.Trigger>
						</Tabs.List>
						<Button variant="ghost" size="sm" icon={iconClose} aria-label="Close panel" />
					</div>
					<Tabs.Content value="files">
						<ul class="files">
							{#each files as file (file.name)}
								<li>
									<button type="button"><Icon icon={file.icon} />{file.name}</button>
								</li>
							{/each}
						</ul>
					</Tabs.Content>
					<Tabs.Content value="terminal" keepMounted class="terminal">
						<ScrollArea class="scrollback" label="Output">
							<pre>{log.join('\n')}</pre>
						</ScrollArea>
						<form onsubmit={run}>
							<span aria-hidden="true">$</span>
							<input bind:value={command} aria-label="Command" autocomplete="off" />
						</form>
					</Tabs.Content>
					<Tabs.Content value="inspector">
						<ol class="events">
							{#each events as event (event.time)}
								<li><time>{event.time}</time>{event.text}</li>
							{/each}
						</ol>
					</Tabs.Content>
				</Tabs.Root>
			</div>
		</Example>

		<Example title="Settings sections">
			<Tabs.Root bind:value={section} orientation="vertical" class="settings">
				<Tabs.List aria-label="Settings">
					{#each sections as { value, label } (value)}
						<Tabs.Trigger {value}>{label}</Tabs.Trigger>
					{/each}
				</Tabs.List>
				{#each sections as { value, label, rows } (value)}
					<Tabs.Content {value}>
						<h3>{label}</h3>
						<dl>
							{#each rows as [term, detail] (term)}
								<dt>{term}</dt>
								<dd>{detail}</dd>
							{/each}
						</dl>
					</Tabs.Content>
				{/each}
			</Tabs.Root>
		</Example>

		<Example title="Segmented">
			<Tabs.Root bind:value={range} class="range">
				<div class="toolbar">
					<Tabs.List variant="segmented" size="sm" aria-label="Range">
						{#each ranges as { value, label } (value)}
							<Tabs.Trigger {value}>{label}</Tabs.Trigger>
						{/each}
					</Tabs.List>
					<Button size="sm" icon={iconDownload}>Export</Button>
				</div>
				{#each ranges as { value, deployments, failed } (value)}
					<Tabs.Content {value}>
						<p class="summary">{deployments} deployments, {failed} failed</p>
					</Tabs.Content>
				{/each}
			</Tabs.Root>
		</Example>

		<Example title="Sizes next to buttons">
			{#each ['sm', 'md'] as const as size (size)}
				<div class="row">
					<Tabs.Root value="day">
						<Tabs.List variant="segmented" {size} aria-label={`Range, ${size}`}>
							{#each ranges as { value, label } (value)}
								<Tabs.Trigger {value}>{label}</Tabs.Trigger>
							{/each}
						</Tabs.List>
					</Tabs.Root>
					<Button {size}>Export</Button>
					<Tabs.Root value="files" class="inline">
						<Tabs.List {size} aria-label={`Panel, ${size}`}>
							<Tabs.Trigger value="files">Files</Tabs.Trigger>
							<Tabs.Trigger value="terminal">Terminal</Tabs.Trigger>
							<Tabs.Trigger value="inspector">Inspector</Tabs.Trigger>
						</Tabs.List>
					</Tabs.Root>
				</div>
			{/each}
		</Example>

		<Example title="Many tabs in a narrow panel">
			<div class="panel narrow">
				<Tabs.Root bind:value={host}>
					<div class="panel-header">
						<Tabs.List size="sm" aria-label="Hosts">
							{#each hosts as name (name)}
								<Tabs.Trigger value={name}>{name}</Tabs.Trigger>
							{/each}
						</Tabs.List>
					</div>
					{#each hosts as name (name)}
						<Tabs.Content value={name}>
							<p class="summary">Logs for {name}, last 15 minutes</p>
						</Tabs.Content>
					{/each}
				</Tabs.Root>
			</div>
		</Example>

		<Example title="Disabled tab">
			<div class="panel narrow">
				<Tabs.Root value="overview">
					<div class="panel-header">
						<Tabs.List size="sm" aria-label="Host">
							<Tabs.Trigger value="overview">Overview</Tabs.Trigger>
							<Tabs.Trigger value="metrics" disabled>Metrics</Tabs.Trigger>
							<Tabs.Trigger value="logs">Logs</Tabs.Trigger>
						</Tabs.List>
					</div>
					<Tabs.Content value="overview">
						<p class="summary">Metrics need the monitoring agent on this host.</p>
					</Tabs.Content>
					<Tabs.Content value="logs">
						<p class="summary">Logs for db-01, last 15 minutes</p>
					</Tabs.Content>
				</Tabs.Root>
			</div>
		</Example>

		<Example title="Glide">
			<div class="experiment">
				<Tabs.Root bind:value={stage}>
					<Tabs.List variant="glide" size="sm" duration={slowDuration} aria-label="Deployment">
						{#each stages as { value, label } (value)}
							<Tabs.Trigger {value}>{label}</Tabs.Trigger>
						{/each}
					</Tabs.List>
					{#each stages as { value, label } (value)}
						<Tabs.Content {value}>
							<p class="summary">{label} for storefront</p>
						</Tabs.Content>
					{/each}
				</Tabs.Root>
				<Tabs.Root bind:value={column} orientation="vertical" class="glide-column">
					<Tabs.List
						variant="glide"
						size="sm"
						duration={slowDuration}
						aria-label="Project settings"
					>
						{#each columns as { value, label } (value)}
							<Tabs.Trigger {value}>{label}</Tabs.Trigger>
						{/each}
					</Tabs.List>
					{#each columns as { value, label } (value)}
						<Tabs.Content {value}>
							<p class="summary">{label} for storefront</p>
						</Tabs.Content>
					{/each}
				</Tabs.Root>
				<label class="slow">
					<input type="checkbox" onchange={toggleSlow} />
					Slow motion
				</label>
			</div>
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
	}

	.panel {
		inline-size: min(100%, calc(var(--palta-space-12) * 9));
		block-size: calc(var(--palta-space-12) * 6);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-base);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
		overflow: hidden;
	}

	.panel.narrow {
		inline-size: min(100%, calc(var(--palta-space-12) * 6));
		block-size: auto;
	}

	.examples :global(.panel-tabs) {
		block-size: 100%;
	}

	.panel-header {
		display: flex;
		align-items: center;
		gap: var(--palta-space-1);
		padding-inline-end: var(--palta-space-1);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-default);
	}

	.dot {
		inline-size: 6px;
		block-size: 6px;
		border-radius: var(--palta-radius-full);
		background-color: var(--palta-color-status-success);
	}

	.hidden-text {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	ul,
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.files {
		display: grid;
		padding: var(--palta-space-1);
	}

	.files button {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		inline-size: 100%;
		min-block-size: var(--palta-control-sm);
		padding-inline: var(--palta-space-2);
		border: 0;
		border-radius: var(--palta-radius-md);
		background: none;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		text-align: start;
		cursor: pointer;
	}

	.files button:focus-visible {
		outline-offset: -2px;
	}

	@media (hover: hover) {
		.files button:hover {
			background-color: var(--palta-color-state-hover);
			color: var(--palta-color-content-primary);
		}
	}

	.examples :global(.terminal) {
		display: flex;
		flex-direction: column;
	}

	.examples :global(.scrollback) {
		flex: 1 1 auto;
	}

	pre {
		margin: 0;
		padding: var(--palta-space-3);
		color: var(--palta-color-content-terminal);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	form {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		padding: var(--palta-space-2) var(--palta-space-3);
		box-shadow: inset 0 1px 0 var(--palta-color-border-subtle);
		color: var(--palta-color-content-tertiary);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
	}

	form input {
		flex: 1 1 auto;
		min-inline-size: 0;
		border: 0;
		background: none;
		color: var(--palta-color-content-terminal);
		font-family: inherit;
		font-size: inherit;
	}

	form input:focus-visible {
		outline: none;
	}

	form:focus-within {
		box-shadow:
			inset 0 1px 0 var(--palta-color-border-subtle),
			inset 0 0 0 2px var(--palta-focus-line);
	}

	.events {
		display: grid;
		gap: var(--palta-space-2);
		padding: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.events li {
		display: flex;
		gap: var(--palta-space-3);
	}

	time {
		color: var(--palta-color-content-tertiary);
		font-family: var(--palta-font-mono);
		font-variant-numeric: tabular-nums;
	}

	.examples :global(.settings) {
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	h3 {
		margin: 0 0 var(--palta-space-3);
		font-size: var(--palta-text-heading);
		line-height: var(--palta-leading-heading);
		font-weight: var(--palta-weight-strong);
		letter-spacing: var(--palta-tracking-heading);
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
		color: var(--palta-color-content-secondary);
	}

	dd {
		margin: 0;
	}

	.examples :global(.range) {
		gap: var(--palta-space-4);
		inline-size: 100%;
	}

	.toolbar,
	.row {
		display: flex;
		align-items: center;
		gap: var(--palta-space-3);
	}

	.row {
		inline-size: 100%;
	}

	.examples :global(.inline) {
		flex: 1 1 auto;
	}

	.experiment {
		display: grid;
		gap: var(--palta-space-2);
		inline-size: min(100%, calc(var(--palta-space-12) * 6));
	}

	.experiment :global(.glide-column) {
		gap: var(--palta-space-3);
		block-size: calc(var(--palta-space-12) * 3.5);
	}

	.slow {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.summary {
		padding: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-variant-numeric: tabular-nums;
	}

	.examples :global(.range .summary) {
		padding: 0;
	}
</style>
