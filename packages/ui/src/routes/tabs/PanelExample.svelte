<!--
@component
A side panel with small tabs for files, a terminal that keeps its scrollback while hidden, and an
event list.
-->
<script lang="ts">
	import { Badge, Button, Icon, ScrollArea, Tabs } from '#lib';
	import {
		iconActivity,
		iconClose,
		iconConsole,
		iconEntry,
		iconFiles,
		iconScript
	} from '#lib/icons/index.js';
	import Panel from './Panel.svelte';

	let panel = $state('files');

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

	const log = $state([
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
</script>

<div class="example">
	<Panel>
		<Tabs.Root bind:value={panel}>
			<div class="panel-header">
				<Tabs.List size="sm" aria-label="Panel">
					<Tabs.Trigger value="files"><Icon icon={iconFiles} />Files</Tabs.Trigger>
					<Tabs.Trigger value="terminal">
						<Icon icon={iconConsole} />Terminal
						<span class="dot"><span class="hidden-text">running</span></span>
					</Tabs.Trigger>
					<Tabs.Trigger value="inspector">
						<Icon icon={iconActivity} />Inspector
						<Badge>{events.length}<span class="hidden-text"> events</span></Badge>
					</Tabs.Trigger>
				</Tabs.List>
				<Button
					variant="ghost"
					size="sm"
					icon={iconClose}
					aria-label="Close panel"
					style="--palta-button-hit-inline: 0px"
				/>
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
	</Panel>
</div>

<style>
	.example {
		display: contents;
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

	/* The button sits on the panel's top and end edges, which clip, so its ring is drawn inside. */
	.example :global(.panel-header > .palta-button:focus-visible) {
		outline-offset: var(--palta-focus-offset-inside);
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
		outline-offset: var(--palta-focus-offset-inside);
	}

	@media (hover: hover) {
		.files button:hover {
			background-color: var(--palta-color-state-hover);
			color: var(--palta-color-content-primary);
		}
	}

	.example :global(.terminal) {
		display: flex;
		flex-direction: column;
	}

	.example :global(.scrollback) {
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
			inset 0 0 0 2px var(--palta-color-focus);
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
</style>
