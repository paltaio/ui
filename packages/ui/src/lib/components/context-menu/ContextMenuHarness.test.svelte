<script lang="ts">
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import * as ContextMenu from './index.js';

	let {
		onOpenChange,
		scene = 'row',
		disabled = false,
		labelledby = false,
		dropdown = false,
		inputs = false,
		ownRadius = false
	}: {
		onOpenChange?: (open: boolean) => void;
		/** `areas` adds a second area beside the first; `nested` puts the first inside an outer area. */
		scene?: 'row' | 'areas' | 'nested';
		disabled?: boolean;
		/** Names the menu with `aria-labelledby` in place of `aria-label`. */
		labelledby?: boolean;
		/** Puts a DropdownMenu trigger in the area. */
		dropdown?: boolean;
		/** Puts a checkbox and a text field in the area. */
		inputs?: boolean;
		/** Gives the area a 10px radius of its own, in the components layer. */
		ownRadius?: boolean;
	} = $props();

	let clicks = $state(0);

	const to = '[data-testid="stage"]';
</script>

{#snippet items()}
	<ContextMenu.Item>Pin</ContextMenu.Item>
	<ContextMenu.Item>Rename</ContextMenu.Item>
	<ContextMenu.Item>Archive</ContextMenu.Item>
{/snippet}

{#snippet host()}
	<ContextMenu.Root {onOpenChange}>
		<ContextMenu.Trigger {disabled} class={ownRadius ? 'own-radius' : undefined} data-testid="area">
			<div style="display: flex; gap: 8px; align-items: center; padding: 8px">
				<span data-testid="cell">web-01</span>
				<button type="button" data-testid="row-button" onclick={() => clicks++}>Open web-01</button>
			</div>
			<button type="button" data-testid="wide" style="display: block; inline-size: 380px">
				Details for web-01
			</button>
			{#if inputs}
				<input type="checkbox" aria-label="Select web-01" data-testid="check" />
				<input aria-label="Note for web-01" data-testid="note" />
			{/if}
			{#if dropdown}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger data-testid="more">More for web-01</DropdownMenu.Trigger>
					<DropdownMenu.Content {to} data-testid="dropdown">
						<DropdownMenu.Item>Pin</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			{/if}
		</ContextMenu.Trigger>
		{#if labelledby}
			<ContextMenu.Content aria-labelledby="menu-heading" {to} data-testid="content">
				{@render items()}
			</ContextMenu.Content>
		{:else}
			<ContextMenu.Content aria-label="Actions for web-01" {to} data-testid="content">
				{@render items()}
			</ContextMenu.Content>
		{/if}
	</ContextMenu.Root>
{/snippet}

<input aria-label="Start" />
<h2 id="menu-heading">Host web-01</h2>

<div data-testid="stage" data-rm="">
	{#if scene === 'nested'}
		<ContextMenu.Root>
			<ContextMenu.Trigger data-testid="outer">
				{@render host()}
				<button type="button" data-testid="outer-button">Transcript</button>
			</ContextMenu.Trigger>
			<ContextMenu.Content aria-label="Transcript actions" {to} data-testid="outer-content">
				<ContextMenu.Item>Copy transcript</ContextMenu.Item>
				<ContextMenu.Item>Clear transcript</ContextMenu.Item>
			</ContextMenu.Content>
		</ContextMenu.Root>
	{:else}
		{@render host()}
	{/if}
	{#if scene === 'areas'}
		<ContextMenu.Root>
			<ContextMenu.Trigger data-testid="area-b">
				<span data-testid="cell-b">web-02</span>
			</ContextMenu.Trigger>
			<ContextMenu.Content aria-label="Actions for web-02" {to} data-testid="content-b">
				<ContextMenu.Item>Pin</ContextMenu.Item>
			</ContextMenu.Content>
		</ContextMenu.Root>
	{/if}
</div>

<p data-testid="clicks">{clicks}</p>

<style>
	@layer palta.components {
		:global(.own-radius) {
			border-radius: 10px;
		}
	}
</style>
