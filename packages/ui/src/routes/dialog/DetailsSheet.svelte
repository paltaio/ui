<!--
@component
A bottom sheet with a grab handle and tabs, each tab a list that scrolls inside it.
-->
<script lang="ts">
	import { Button, Dialog, Icon, ScrollArea, Tabs } from '#lib';
	import { iconActivity, iconConsole, iconFiles } from '#lib/icons/index.js';
	import { events, files, log } from './panel.js';
	import './rows.css';
</script>

<Dialog.Root>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} icon={iconConsole}>Deploy details</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content side="bottom" handle height="fixed" closeButton class="details">
		<Dialog.Title>Deploy 4.18.2</Dialog.Title>
		<Dialog.Description>Started 14:02 on 4 hosts.</Dialog.Description>
		<Tabs.Root value="files" class="tabs">
			<Tabs.List size="sm" class="tab-list" aria-label="Deploy details">
				<Tabs.Trigger value="files"><Icon icon={iconFiles} />Files</Tabs.Trigger>
				<Tabs.Trigger value="terminal"><Icon icon={iconConsole} />Terminal</Tabs.Trigger>
				<Tabs.Trigger value="events"><Icon icon={iconActivity} />Events</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="files" class="panel">
				<ScrollArea class="scroll" label="Files">
					<ul class="dialog-rows">
						{#each files as { path, size } (path)}
							<li><span class="text">{path}</span><span class="meta">{size}</span></li>
						{/each}
					</ul>
				</ScrollArea>
			</Tabs.Content>
			<Tabs.Content value="terminal" class="panel" keepMounted>
				<ScrollArea class="scroll" label="Output">
					<pre>{log}</pre>
				</ScrollArea>
			</Tabs.Content>
			<Tabs.Content value="events" class="panel">
				<ScrollArea class="scroll" label="Events">
					<ol class="dialog-rows">
						{#each events as { time, text } (time)}
							<li><time class="meta">{time}</time><span class="text">{text}</span></li>
						{/each}
					</ol>
				</ScrollArea>
			</Tabs.Content>
		</Tabs.Root>
	</Dialog.Content>
</Dialog.Root>

<style>
	/*
	 * The tabs take the height left under the header, and each list scrolls inside its panel, down
	 * to the sheet's edge, clear of the device's bottom inset.
	 */
	:global(.details) {
		padding-block-end: 0;
	}

	:global(.details .tabs) {
		flex: 1 1 auto;
		min-block-size: 0;
		margin-inline: calc(var(--palta-space-5) * -1);
	}

	:global(.details .tab-list) {
		padding-inline: var(--palta-space-5);
		border-block-end: 1px solid var(--palta-color-border-default);
	}

	:global(.details .panel) {
		display: flex;
		flex-direction: column;
	}

	:global(.details .scroll) {
		flex: 1 1 auto;
	}

	.dialog-rows {
		padding: var(--palta-space-2) var(--palta-space-5)
			calc(var(--palta-space-5) + var(--palta-dialog-safe-bottom));
	}

	pre {
		margin: 0;
		padding: var(--palta-space-3) var(--palta-space-5)
			calc(var(--palta-space-5) + var(--palta-dialog-safe-bottom));
		color: var(--palta-color-content-terminal);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
