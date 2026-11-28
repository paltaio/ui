<!--
@component
A terminal with a Terminal and an Output tab, filling its panel. A click on a tab calls `onopen`.
-->
<script lang="ts">
	import { Icon, ScrollArea, Tabs } from '#lib';
	import { iconConsole, iconList } from '#lib/icons/index.js';
	import { deployLog } from './deploy-log.js';

	interface Props {
		/** Bindable. The height of the tab header, in pixels. */
		header?: number;
		onopen: () => void;
	}

	let { header = $bindable(0), onopen }: Props = $props();
	let tab = $state('terminal');

	const output = [
		'build web:4.18.2',
		'  compiled 214 modules in 3.1s',
		'  wrote dist/server.js, 412 KB',
		'push registry.local/web:4.18.2 done'
	];
</script>

<div class="terminal">
	<Tabs.Root bind:value={tab}>
		<div class="header" bind:offsetHeight={header}>
			<Tabs.List size="sm" aria-label="Terminal panel">
				<Tabs.Trigger value="terminal" onclick={onopen}>
					<Icon icon={iconConsole} />Terminal
				</Tabs.Trigger>
				<Tabs.Trigger value="output" onclick={onopen}>
					<Icon icon={iconList} />Output
				</Tabs.Trigger>
			</Tabs.List>
		</div>
		<Tabs.Content value="terminal" class="body">
			<ScrollArea label="Terminal output">
				<pre>{deployLog.join('\n')}</pre>
			</ScrollArea>
		</Tabs.Content>
		<Tabs.Content value="output" class="body">
			<ScrollArea label="Build output">
				<pre>{output.join('\n')}</pre>
			</ScrollArea>
		</Tabs.Content>
	</Tabs.Root>
</div>

<style>
	.terminal {
		display: flex;
		flex: 1 1 auto;
		flex-direction: column;
		min-block-size: 0;
		background-color: var(--palta-color-surface-base);
	}

	.terminal > :global(.palta-tabs) {
		flex: 1 1 auto;
		min-block-size: 0;
	}

	.header {
		flex: none;
		padding: var(--palta-space-1);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-default);
	}

	/* A focused panel's ring takes the place of the divider above it. */
	.terminal:has(:global(.palta-tabs-content:focus-visible)) .header {
		box-shadow: none;
	}

	.terminal :global(.body) {
		display: flex;
		flex-direction: column;
	}

	.terminal :global(.body > .palta-scroll-area) {
		flex: 1 1 auto;
	}

	pre {
		margin: 0;
		padding: var(--palta-space-3);
		color: var(--palta-color-content-terminal);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	/*
	 * Forced colors drop box shadows, so the line under the tab row is a 1px CanvasText line. It
	 * sits under the row's parts, so the selected tab's line, hover lines and focus rings show
	 * whole, and it is gone while the panel shows its focus ring.
	 */
	@media (forced-colors: active) {
		.header {
			isolation: isolate;
			position: relative;
		}

		.header::after {
			z-index: -1;
			position: absolute;
			inset-inline: 0;
			inset-block-end: 0;
			block-size: 1px;
			background-color: CanvasText;
			content: '';
			pointer-events: none;
		}

		.terminal:has(:global(.palta-tabs-content:focus-visible)) .header::after {
			content: none;
		}
	}
</style>
