<script lang="ts">
	import { Button, Tabs } from '#lib';
	import { iconDownload } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import ClosableCountsExample from './ClosableCountsExample.svelte';
	import CountsExample from './CountsExample.svelte';
	import EmptyTabsExample from './EmptyTabsExample.svelte';
	import GlideExample from './GlideExample.svelte';
	import NarrowListExample from './NarrowListExample.svelte';
	import Panel from './Panel.svelte';
	import PanelExample from './PanelExample.svelte';
	import SettingsExample from './SettingsExample.svelte';
	import TerminalsExample from './TerminalsExample.svelte';

	let range = $state('week');
	let host = $state('web-01');
	let people = $state('members');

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
			<PanelExample />
		</Example>

		<Example title="Settings sections">
			<SettingsExample />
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
			<Panel narrow>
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
			</Panel>
		</Example>

		<Example title="Selected tab in a narrow list">
			<NarrowListExample />
		</Example>

		<Example title="Disabled tab">
			<Panel narrow>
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
			</Panel>
		</Example>

		<Example title="Glide">
			<GlideExample />
		</Example>

		<Example title="Counts">
			<CountsExample />
		</Example>

		<Example title="Counts in a column">
			<Tabs.Root bind:value={people} orientation="vertical" class="people">
				<Tabs.List size="sm" aria-label="People">
					<Tabs.Trigger value="members" count={24}>Members</Tabs.Trigger>
					<Tabs.Trigger value="owners" count={1}>Owners</Tabs.Trigger>
					<Tabs.Trigger value="invitations" count={3}>Invitations</Tabs.Trigger>
					<Tabs.Trigger value="requests" dot>Requests</Tabs.Trigger>
					<Tabs.Trigger value="service" count={2} disabled>Service accounts</Tabs.Trigger>
					<Tabs.Trigger value="removed" count={0}>Removed</Tabs.Trigger>
				</Tabs.List>
				<Tabs.Content value="members">
					<p class="summary">
						People who can open this workspace. Service accounts are listed for admins only.
					</p>
				</Tabs.Content>
				<Tabs.Content value="owners">
					<p class="summary">People who can delete this workspace.</p>
				</Tabs.Content>
				<Tabs.Content value="invitations">
					<p class="summary">Invitations sent and not accepted yet.</p>
				</Tabs.Content>
				<Tabs.Content value="requests">
					<p class="summary">People who asked to join.</p>
				</Tabs.Content>
				<Tabs.Content value="removed">
					<p class="summary">No one was removed.</p>
				</Tabs.Content>
			</Tabs.Root>
		</Example>

		<Example title="Counts on closable tabs">
			<ClosableCountsExample />
		</Example>

		<Example title="Empty tabs">
			<EmptyTabsExample />
		</Example>

		<Example title="Terminals">
			<TerminalsExample />
		</Example>
	</div>
</ComponentPage>

<style>
	.examples {
		display: contents;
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

	.examples :global(.people) {
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.examples :global(.inline) {
		flex: 1 1 auto;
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
