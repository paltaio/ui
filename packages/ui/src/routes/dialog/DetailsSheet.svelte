<!--
@component
A bottom sheet with a grab handle and tabs, each tab a list that scrolls inside it. `header` and
`corner` are the title and close button snippets of the dialog page.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button, Dialog, Icon, ScrollArea, Tabs } from '#lib';
	import { iconActivity, iconConsole, iconFiles } from '#lib/icons/index.js';
	import { events, files, log } from './panel.js';

	interface Props {
		header: Snippet<[string, string?]>;
		corner: Snippet;
	}

	let { header, corner }: Props = $props();
</script>

<Dialog.Root>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} icon={iconConsole}>Deploy details</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content side="bottom" handle class="details">
		{@render header('Deploy 4.18.2', 'Started 14:02 on 4 hosts.')}
		<Tabs.Root value="files" class="tabs">
			<Tabs.List size="sm" class="tab-list" aria-label="Deploy details">
				<Tabs.Trigger value="files"><Icon icon={iconFiles} />Files</Tabs.Trigger>
				<Tabs.Trigger value="terminal"><Icon icon={iconConsole} />Terminal</Tabs.Trigger>
				<Tabs.Trigger value="events"><Icon icon={iconActivity} />Events</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="files" class="panel">
				<ScrollArea class="scroll" label="Files">
					<ul class="rows">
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
					<ol class="rows">
						{#each events as { time, text } (time)}
							<li><time class="meta">{time}</time><span class="text">{text}</span></li>
						{/each}
					</ol>
				</ScrollArea>
			</Tabs.Content>
		</Tabs.Root>
		{@render corner()}
	</Dialog.Content>
</Dialog.Root>

<style>
	/* The tabs take the height left under the header, and each list scrolls inside its panel. */
	:global(.details) {
		block-size: 36rem;
		padding-block-end: 0;
	}

	:global(.details .tabs) {
		flex: 1 1 auto;
		min-block-size: 0;
		margin-inline: calc(var(--palta-space-5) * -1);
	}

	:global(.details .tab-list) {
		padding-inline: var(--palta-space-5);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-subtle);
	}

	:global(.details .panel) {
		display: flex;
		flex-direction: column;
	}

	:global(.details .scroll) {
		flex: 1 1 auto;
	}

	.rows {
		display: grid;
		margin: 0;
		padding: var(--palta-space-2) var(--palta-space-5) var(--palta-space-5);
		list-style: none;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.rows li {
		display: flex;
		align-items: baseline;
		gap: var(--palta-space-3);
		padding-block: var(--palta-space-2);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-subtle);
	}

	.text {
		flex: 1 1 auto;
		min-inline-size: 0;
		overflow-wrap: anywhere;
		color: var(--palta-color-content-secondary);
	}

	.meta {
		flex: none;
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
	}

	pre {
		margin: 0;
		padding: var(--palta-space-3) var(--palta-space-5) var(--palta-space-5);
		color: var(--palta-color-content-terminal);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
