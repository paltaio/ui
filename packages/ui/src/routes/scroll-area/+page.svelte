<script lang="ts">
	import { Icon, ScrollArea, Separator, type ScrollAreaType } from '#lib';
	import {
		iconActivity,
		iconFiles,
		iconHome,
		iconMembers,
		iconProject,
		iconSettings,
		iconSnapshot
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const actions = [
		'Backup finished',
		'Snapshot created',
		'Job queued',
		'Certificate renewed',
		'Disk usage above 80%',
		'Deploy started',
		'Deploy finished',
		'User signed in'
	];
	const hosts = ['db-01', 'web-02', 'cache-01', 'build-03', 'files-01'];
	const events = Array.from({ length: 60 }, (_, index) => ({
		time: `14:${String(59 - index).padStart(2, '0')}`,
		action: actions[(index * 3) % actions.length],
		host: hosts[index % hosts.length]
	}));

	const servers = [
		[
			'db-01',
			'eu-west',
			'34%',
			'12.4 / 32 GB',
			'61%',
			'41 days',
			'6.8.12',
			'Online',
			'10.0.1.11',
			'02:00 today'
		],
		[
			'db-02',
			'eu-west',
			'29%',
			'11.9 / 32 GB',
			'58%',
			'41 days',
			'6.8.12',
			'Online',
			'10.0.1.12',
			'02:00 today'
		],
		[
			'web-01',
			'us-east',
			'72%',
			'5.1 / 8 GB',
			'33%',
			'12 days',
			'6.8.12',
			'Online',
			'10.0.2.21',
			'02:10 today'
		],
		[
			'web-02',
			'us-east',
			'68%',
			'4.8 / 8 GB',
			'35%',
			'12 days',
			'6.8.12',
			'Updating',
			'10.0.2.22',
			'02:10 today'
		],
		[
			'cache-01',
			'eu-central',
			'11%',
			'14.2 / 16 GB',
			'8%',
			'93 days',
			'6.6.40',
			'Online',
			'10.0.3.31',
			'Yesterday'
		],
		[
			'build-03',
			'eu-central',
			'97%',
			'28.6 / 64 GB',
			'82%',
			'3 days',
			'6.8.12',
			'Online',
			'10.0.3.43',
			'02:20 today'
		],
		[
			'files-01',
			'ap-south',
			'6%',
			'2.2 / 8 GB',
			'91%',
			'201 days',
			'6.1.112',
			'Attention',
			'10.0.4.51',
			'5 days ago'
		],
		[
			'mail-01',
			'us-west',
			'0%',
			'0 / 4 GB',
			'47%',
			'0 days',
			'6.8.12',
			'Offline',
			'10.0.5.61',
			'Never'
		]
	];
	const columns = [
		'Host',
		'Region',
		'CPU',
		'Memory',
		'Disk',
		'Uptime',
		'Kernel',
		'Status',
		'Address',
		'Last backup'
	];

	const workspace = [
		{ icon: iconHome, label: 'Overview' },
		{ icon: iconActivity, label: 'Activity' },
		{ icon: iconFiles, label: 'Files' },
		{ icon: iconMembers, label: 'Members' },
		{ icon: iconSettings, label: 'Settings' }
	];
	const projects = [
		'Website redesign',
		'Billing service',
		'Mobile app',
		'Data pipeline',
		'Design tokens',
		'Docs site',
		'Onboarding',
		'Search',
		'Payments',
		'Analytics',
		'Status page',
		'Release notes',
		'Support inbox',
		'Marketing site'
	];
	const archive = ['2026 Q2', '2026 Q1', '2025 Q4', '2025 Q3'];

	const log = Array.from({ length: 40 }, (_, index) => {
		const host = hosts[index % hosts.length];
		const second = String((index * 7) % 60).padStart(2, '0');
		return `2026-10-06T14:02:${second}Z info  backup  ${host}  wrote ${1200 + index * 37} blocks to /srv/backup/${host}/2026-10-06.tar.zst (${410 + index} MB, 38.${index % 10} MB/s)`;
	});

	const types: ScrollAreaType[] = ['hover', 'scroll', 'auto'];
</script>

<ComponentPage name="ScrollArea" doc="scroll-area">
	<div class="areas">
		<Example title="A list in a fixed height">
			<ScrollArea class="frame list" data-ring label="Recent events">
				<ol class="events">
					{#each events as { time, action, host } (time)}
						<li>
							<time>{time}</time>
							<span>{action}</span>
							<span class="host">{host}</span>
						</li>
					{/each}
				</ol>
			</ScrollArea>
		</Example>

		<Example title="A wide table">
			<ScrollArea orientation="horizontal" class="frame wide" data-ring label="Servers">
				<table>
					<thead>
						<tr>
							{#each columns as column (column)}
								<th scope="col">{column}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each servers as row (row[0])}
							<tr>
								{#each columns as column, index (column)}
									<td>{row[index]}</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</ScrollArea>
		</Example>

		<Example title="A sidebar">
			<ScrollArea class="frame sidebar" data-ring>
				<nav aria-label="Workspace">
					<ul>
						{#each workspace as { icon, label } (label)}
							<li><Icon {icon} />{label}</li>
						{/each}
					</ul>
					<Separator />
					<h3>Projects</h3>
					<ul>
						{#each projects as project (project)}
							<li><Icon icon={iconProject} />{project}</li>
						{/each}
					</ul>
					<Separator />
					<h3>Archive</h3>
					<ul>
						{#each archive as quarter (quarter)}
							<li><Icon icon={iconSnapshot} />{quarter}</li>
						{/each}
					</ul>
				</nav>
			</ScrollArea>
		</Example>

		<Example title="Both axes">
			<ScrollArea orientation="both" class="frame log" data-ring label="Backup log">
				<pre>{log.join('\n')}</pre>
			</ScrollArea>
		</Example>

		<Example title="When the scrollbar shows">
			{#each types as type (type)}
				<figure>
					<ScrollArea {type} class="frame small" data-ring label={`Events, ${type}`}>
						<ol class="events">
							{#each events.slice(0, 20) as { time, action } (time)}
								<li><time>{time}</time><span>{action}</span></li>
							{/each}
						</ol>
					</ScrollArea>
					<figcaption><code>type="{type}"</code></figcaption>
				</figure>
			{/each}
		</Example>

		<Example title="Cards that snap into place">
			<ScrollArea
				orientation="horizontal"
				class="frame wide"
				data-ring
				viewportClass="snap"
				label="Snapshots, snapping"
			>
				<ul class="cards">
					{#each { length: 12 }, index (index)}
						<li class="snap-card">
							<strong>Snapshot {index + 1}</strong>
							<span>{410 + index * 12} MB</span>
						</li>
					{/each}
				</ul>
			</ScrollArea>
		</Example>

		<Example title="Fading edges">
			<figure>
				<ScrollArea fade class="frame small" data-ring label="Events, fading">
					<ol class="events">
						{#each events.slice(0, 20) as { time, action } (time)}
							<li><time>{time}</time><span>{action}</span></li>
						{/each}
					</ol>
				</ScrollArea>
				<figcaption><code>fade</code></figcaption>
			</figure>
			<figure class="grow">
				<ScrollArea orientation="horizontal" fade class="frame" data-ring label="Snapshots, fading">
					<ul class="cards">
						{#each { length: 12 }, index (index)}
							<li>
								<strong>Snapshot {index + 1}</strong>
								<span>{410 + index * 12} MB</span>
							</li>
						{/each}
					</ul>
				</ScrollArea>
				<figcaption><code>orientation="horizontal" fade</code></figcaption>
			</figure>
		</Example>

		<Example title="Fading, a few pixels over">
			<figure>
				<ScrollArea fade class="frame few" data-ring label="Events, a few pixels over">
					<ol class="events">
						{#each events.slice(0, 6) as { time, action } (time)}
							<li><time>{time}</time><span>{action}</span></li>
						{/each}
					</ol>
				</ScrollArea>
				<figcaption>8px over</figcaption>
			</figure>
			<figure>
				<ScrollArea fade class="frame few" data-ring label="Events, a row and 8px over">
					<ol class="events">
						{#each events.slice(0, 7) as { time, action } (time)}
							<li><time>{time}</time><span>{action}</span></li>
						{/each}
					</ol>
				</ScrollArea>
				<figcaption>One row and 8px over</figcaption>
			</figure>
		</Example>

		<Example title="Right to left">
			<div dir="rtl" class="rtl">
				<ScrollArea orientation="horizontal" type="auto" class="frame" data-ring label="Snapshots">
					<ul class="cards">
						{#each { length: 12 }, index (index)}
							<li>
								<strong>Snapshot {index + 1}</strong>
								<span><bdi>{410 + index * 12} MB</bdi></span>
							</li>
						{/each}
					</ul>
				</ScrollArea>
			</div>
		</Example>
	</div>
</ComponentPage>

<style>
	.areas {
		display: contents;
	}

	.areas :global(.frame) {
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.areas :global(.list) {
		inline-size: 100%;
		block-size: calc(var(--palta-space-12) * 6);
	}

	.areas :global(.wide),
	.rtl {
		inline-size: 100%;
	}

	.areas :global(.sidebar) {
		inline-size: calc(var(--palta-space-12) * 5);
		block-size: calc(var(--palta-space-12) * 7);
	}

	.areas :global(.log) {
		inline-size: 100%;
		block-size: calc(var(--palta-space-12) * 5);
	}

	.areas :global(.snap) {
		scroll-snap-type: x mandatory;
		scroll-padding-inline: var(--palta-space-3);
		scroll-behavior: smooth;
	}

	.snap-card {
		scroll-snap-align: start;
	}

	.grow {
		flex: 1 1 calc(var(--palta-space-12) * 6);
		min-inline-size: 0;
	}

	.areas :global(.small) {
		inline-size: calc(var(--palta-space-12) * 4);
		block-size: calc(var(--palta-space-12) * 4);
	}

	/* Six event rows and the list's padding, less 8px. Wide enough that no event wraps. */
	.areas :global(.few) {
		inline-size: calc(var(--palta-space-12) * 5);
		block-size: calc(
			6 * (2 * var(--palta-space-1) + var(--palta-leading-small)) + 2 * var(--palta-space-1) - 8px
		);
	}

	ol,
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.events {
		padding-block: var(--palta-space-1);
	}

	.events li {
		display: flex;
		gap: var(--palta-space-3);
		padding-block: var(--palta-space-1);
		padding-inline: var(--palta-space-3);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.events time,
	.host {
		color: var(--palta-color-content-tertiary);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-caption);
	}

	.host {
		margin-inline-start: auto;
	}

	table {
		border-collapse: collapse;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		white-space: nowrap;
	}

	th,
	td {
		padding-block: var(--palta-space-2);
		padding-inline: var(--palta-space-4);
		text-align: start;
	}

	th {
		color: var(--palta-color-content-tertiary);
		font-weight: var(--palta-weight-medium);
	}

	tbody tr {
		box-shadow: inset 0 1px 0 var(--palta-color-border-subtle);
	}

	nav {
		display: grid;
		gap: var(--palta-space-2);
		padding: var(--palta-space-2);
	}

	nav li {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		min-block-size: var(--palta-control-sm);
		padding-inline: var(--palta-space-2);
		border-radius: var(--palta-radius-sm);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
	}

	h3 {
		margin: 0;
		padding-inline: var(--palta-space-2);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
		font-weight: var(--palta-weight-medium);
	}

	pre {
		margin: 0;
		padding: var(--palta-space-3);
		color: var(--palta-color-content-terminal);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-mono);
	}

	figure {
		display: grid;
		gap: var(--palta-space-2);
		margin: 0;
	}

	figcaption {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
	}

	.cards {
		display: flex;
		gap: var(--palta-space-3);
		padding: var(--palta-space-3);
	}

	.cards li {
		display: grid;
		flex-shrink: 0;
		gap: var(--palta-space-1);
		inline-size: calc(var(--palta-space-12) * 3);
		padding: var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-surface-card);
		box-shadow: var(--palta-shadow-card);
		font-size: var(--palta-text-small);
	}

	.cards span {
		color: var(--palta-color-content-tertiary);
	}

	/*
	 * Forced colors drop box shadows: the cards take an outline inside their box, and the line above
	 * each table row is a 1px CanvasText line.
	 */
	@media (forced-colors: active) {
		.cards li {
			outline: 1px solid CanvasText;
			outline-offset: -1px;
		}

		tbody td {
			position: relative;
		}

		tbody td::after {
			position: absolute;
			inset-inline: 0;
			inset-block-start: 0;
			block-size: 1px;
			background-color: CanvasText;
			content: '';
			pointer-events: none;
		}
	}
</style>
