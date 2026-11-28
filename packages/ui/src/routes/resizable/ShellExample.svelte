<!--
@component
An app shell: a sidebar, a page, and a details panel beside it that collapses, and on a narrow
screen opens as a sheet.
-->
<script lang="ts">
	import { Badge, Breakpoint, Button, Icon, Resizable, ScrollArea, Sidebar, Tabs } from '#lib';
	import {
		iconActivity,
		iconClose,
		iconConsole,
		iconDock,
		iconFiles,
		iconHome,
		iconRuns,
		iconServer,
		iconSettings
	} from '#lib/icons/index.js';
	import Files from './Files.svelte';
	import { deployLog } from './deploy-log.js';

	/** Below the `panel` breakpoint the details panel is a sheet. */
	const narrow = new Breakpoint('panel');

	const shell = $state({
		sidebarOpen: false,
		sidebarSheetOpen: false,
		collapsed: false,
		sheetOpen: false,
		tab: 'files'
	});

	const detailsOpen = $derived(narrow.below ? shell.sheetOpen : !shell.collapsed);

	function toggleDetails() {
		if (narrow.below) shell.sheetOpen = !shell.sheetOpen;
		else shell.collapsed = !shell.collapsed;
	}

	/** Only the sheet, a dialog, moves focus to a tab as it opens. */
	const sheetFocus = (tab: string) => narrow.below && shell.tab === tab;

	function closeDetails() {
		shell.sheetOpen = false;
		shell.collapsed = true;
	}

	const pages = [
		{ label: 'Overview', icon: iconHome },
		{ label: 'Deployments', icon: iconRuns, active: true },
		{ label: 'Hosts', icon: iconServer },
		{ label: 'Settings', icon: iconSettings }
	];

	const events = [
		{ time: '14:02:11', text: 'Deploy started on web-01' },
		{ time: '14:02:48', text: 'Health check passed on web-01' },
		{ time: '14:03:05', text: 'Snapshot created for db-01' }
	];
</script>

<div class="frame" data-ring>
	<Sidebar.Root
		shortcut={false}
		bind:open={shell.sidebarOpen}
		bind:sheetOpen={shell.sidebarSheetOpen}
	>
		<Sidebar.Panel label="Deployments">
			<Sidebar.Content>
				<Sidebar.Menu>
					{#each pages as page (page.label)}
						<Sidebar.Item>
							<Sidebar.Button icon={page.icon} active={page.active}>{page.label}</Sidebar.Button>
						</Sidebar.Item>
					{/each}
				</Sidebar.Menu>
			</Sidebar.Content>
		</Sidebar.Panel>
		<Sidebar.Inset>
			<Resizable.Group>
				<Resizable.Panel minSize={240} unit="px">
					<div class="bar">
						<Sidebar.Trigger />
						<h3>Deploy 4f2a1c to production</h3>
						<Button
							size="sm"
							variant="ghost"
							icon={iconDock}
							class="details-toggle"
							aria-label="Toggle details"
							aria-expanded={detailsOpen}
							aria-controls={detailsOpen ? 'shell-details' : undefined}
							onclick={toggleDetails}
						/>
					</div>
					<div class="page">
						<dl>
							<dt>Status</dt>
							<dd><Badge tone="info">Running</Badge></dd>
							<dt>Hosts</dt>
							<dd>web-01, web-02</dd>
							<dt>Image</dt>
							<dd>registry.local/web:4.18.2</dd>
							<dt>Started</dt>
							<dd>2m ago</dd>
						</dl>
					</div>
				</Resizable.Panel>
				<Resizable.Handle aria-label="Resize details" class="details-handle" />
				<Resizable.Panel
					id="shell-details"
					defaultSize={320}
					minSize={288}
					maxSize={440}
					unit="px"
					collapsible
					bind:collapsed={shell.collapsed}
					sheet={narrow.below}
					bind:sheetOpen={shell.sheetOpen}
					label="Details"
					class="details"
				>
					<Tabs.Root bind:value={shell.tab} class="details-tabs">
						<div class="details-header">
							<Tabs.List size="sm" aria-label="Details">
								<!-- In the sheet, focus starts on the selected tab. -->
								<Tabs.Trigger value="files" autofocus={sheetFocus('files')}>
									<Icon icon={iconFiles} />Files
								</Tabs.Trigger>
								<Tabs.Trigger value="terminal" autofocus={sheetFocus('terminal')}>
									<Icon icon={iconConsole} />Terminal
								</Tabs.Trigger>
								<Tabs.Trigger value="inspector" autofocus={sheetFocus('inspector')}>
									<Icon icon={iconActivity} />Inspector
								</Tabs.Trigger>
							</Tabs.List>
							<Button
								size="sm"
								variant="ghost"
								icon={iconClose}
								aria-label="Close details"
								onclick={closeDetails}
							/>
						</div>
						<Tabs.Content value="files">
							<Files />
						</Tabs.Content>
						<Tabs.Content value="terminal" class="details-terminal">
							<ScrollArea class="scrollback" label="Output">
								<pre>{deployLog.join('\n')}</pre>
							</ScrollArea>
						</Tabs.Content>
						<Tabs.Content value="inspector">
							<ol class="events">
								{#each events as event (event.time)}
									<li><time>{event.time}</time>{event.text}</li>
								{/each}
							</ol>
						</Tabs.Content>
					</Tabs.Root>
				</Resizable.Panel>
			</Resizable.Group>
		</Sidebar.Inset>
	</Sidebar.Root>
</div>

<style>
	.frame {
		inline-size: 100%;
		block-size: 36rem;
		overflow: hidden;
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.frame :global(.palta-sidebar-root) {
		block-size: 100%;
	}

	/* The page's bar lines up with the tab row of the details, as one row across the shell. */
	.bar {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		min-inline-size: 0;
		min-block-size: var(--palta-control-sm);
		padding-inline: var(--palta-space-1);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-default);
	}

	/* The icon shows a panel on the left; mirrored, it shows the details on the right. */
	.bar :global(.details-toggle) {
		margin-inline-start: auto;
	}

	.bar :global(.details-toggle > .palta-icon) {
		scale: -1 1;
	}

	.bar :global(.details-toggle > .palta-icon:dir(rtl)) {
		scale: 1 1;
	}

	/* The panel clips at its top edge, where these buttons sit, so their ring is drawn inside. */
	.bar :global(.palta-button:focus-visible),
	.details-header :global(.palta-button:focus-visible) {
		outline-offset: var(--palta-focus-offset-inside);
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
		padding: var(--palta-space-4);
	}

	dl {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		align-items: center;
		gap: var(--palta-space-2) var(--palta-space-6);
		margin: 0;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	dt {
		color: var(--palta-color-content-tertiary);
	}

	dd {
		justify-self: start;
		min-inline-size: 0;
		margin: 0;
		overflow-wrap: anywhere;
		font-variant-numeric: tabular-nums;
	}

	/*
	 * `narrow.below` is false until mount, so the server renders the details in the group. Below the
	 * `panel` breakpoint they stay hidden until the page hydrates and moves them to the sheet.
	 */
	@media not all and (min-width: 960px) {
		.frame :global(:is(.details, .details-handle)) {
			display: none;
		}
	}

	.frame :global(.details-tabs) {
		flex: 1 1 auto;
		min-block-size: 0;
	}

	.details-header > :global(.palta-tabs-bar) {
		flex: 1 1 0;
		min-inline-size: 0;
	}

	.details-header {
		display: flex;
		align-items: center;
		gap: var(--palta-space-1);
		padding-inline-end: var(--palta-space-1);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-default);
	}

	/* A focused panel's ring takes the place of the divider above it. */
	:global(.palta-tabs):has(> :global(.palta-tabs-content:focus-visible)) > .details-header {
		box-shadow: none;
	}

	.frame :global(.details-terminal) {
		display: flex;
		flex-direction: column;
	}

	.frame :global(.scrollback) {
		flex: 1 1 auto;
	}

	pre {
		margin: 0;
		padding: var(--palta-space-3);
		color: var(--palta-color-content-terminal);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.events {
		display: grid;
		gap: var(--palta-space-2);
		margin: 0;
		padding: var(--palta-space-3);
		list-style: none;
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

	/*
	 * Forced colors drop box shadows, so the lines under the page's bar and the details' tab row are
	 * 1px CanvasText lines instead. They sit under the rows' parts, so the selected tab's line, hover
	 * lines and focus rings show whole, and the details' line is gone while its panel shows its focus
	 * ring.
	 */
	@media (forced-colors: active) {
		.bar,
		.details-header {
			isolation: isolate;
			position: relative;
		}

		.bar::after,
		.details-header::after {
			z-index: -1;
			position: absolute;
			inset-inline: 0;
			inset-block-end: 0;
			block-size: 1px;
			background-color: CanvasText;
			content: '';
			pointer-events: none;
		}

		:global(.palta-tabs):has(> :global(.palta-tabs-content:focus-visible))
			> .details-header::after {
			content: none;
		}
	}
</style>
