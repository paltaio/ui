<!--
@component
A panel whose terminal tabs close and whose add button opens another, between a Files tab and an
Events tab that stay, with switches for the glide look and the small size.
-->
<script lang="ts">
	import { Button, Icon, Input, Switch, Tabs } from '#lib';
	import { iconConsole, iconPlus } from '#lib/icons/index.js';

	let panel = $state('files');
	let glide = $state(false);
	let small = $state(false);
	const size = $derived(small ? 'sm' : 'md');

	const terminals = $state([
		{ value: 'terminal-1', label: 'Terminal 1', icon: true },
		{ value: 'terminal-2', label: 'Terminal 2', icon: false },
		{ value: 'access-log', label: 'tail -f /var/log/nginx/access.log', icon: false }
	]);
	let opened = 2;

	function add() {
		opened += 1;
		const value = `terminal-${opened}`;
		terminals.push({ value, label: `Terminal ${opened}`, icon: false });
		panel = value;
	}

	function close(value: string) {
		const index = terminals.findIndex((terminal) => terminal.value === value);
		if (index !== -1) terminals.splice(index, 1);
	}
</script>

{#snippet newTerminal()}
	<Button variant="ghost" {size} icon={iconPlus} aria-label="New terminal" onclick={add} />
{/snippet}

<div class="terminals">
	<div class="panel">
		<Tabs.Root bind:value={panel} onClose={close}>
			<div class={['header', glide && 'glide']}>
				<Tabs.List
					variant={glide ? 'glide' : 'line'}
					{size}
					end={newTerminal}
					aria-label="Terminals"
				>
					<Tabs.Trigger value="files">Files</Tabs.Trigger>
					{#each terminals as terminal (terminal.value)}
						<Tabs.Trigger value={terminal.value} closable>
							{#if terminal.icon}<Icon icon={iconConsole} />{/if}{terminal.label}
						</Tabs.Trigger>
					{/each}
					<Tabs.Trigger value="events">Events</Tabs.Trigger>
				</Tabs.List>
			</div>
			<Tabs.Content value="files">
				<p class="summary">deploy.ts, routes.ts and 2 more</p>
			</Tabs.Content>
			{#each terminals as terminal (terminal.value)}
				<Tabs.Content value={terminal.value} class="body">
					<Input aria-label={`Command in ${terminal.label}`} placeholder="Type a command" />
				</Tabs.Content>
			{/each}
			<Tabs.Content value="events">
				<p class="summary">Snapshot created for db-01</p>
			</Tabs.Content>
		</Tabs.Root>
	</div>
	<div class="options">
		<label class="option">
			<Switch size="sm" bind:checked={glide} />
			Glide
		</label>
		<label class="option">
			<Switch size="sm" bind:checked={small} />
			Small
		</label>
	</div>
</div>

<style>
	.terminals {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.panel {
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
		overflow: hidden;
	}

	.header {
		padding-inline-end: var(--palta-space-1);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-default);
	}

	/* A panel's bottom corners are the panel's, so its ring nests in them. */
	.panel :global(.palta-tabs-content) {
		border-end-start-radius: var(--palta-radius-lg);
		border-end-end-radius: var(--palta-radius-lg);
	}

	/* A focused panel's ring takes the place of the divider above it. */
	.panel:has(:global(.palta-tabs-content:focus-visible)) .header {
		box-shadow: none;
	}

	.header.glide {
		padding: var(--palta-space-2);
	}

	.panel :global(.body) {
		padding: var(--palta-space-3);
	}

	.summary {
		padding: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.options {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-4);
	}

	.option {
		display: inline-flex;
		align-items: center;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	/*
	 * Forced colors drop box shadows, so the panel takes an outline for its ring, and the line
	 * under the tab row is a 1px CanvasText line. The line sits under the row's parts, so the
	 * selected tab's line, hover lines and focus rings show whole, and it is gone while the
	 * panel shows its focus ring.
	 */
	@media (forced-colors: active) {
		.panel {
			outline: 1px solid CanvasText;
		}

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

		.panel:has(:global(.palta-tabs-content:focus-visible)) .header::after {
			content: none;
		}
	}
</style>
