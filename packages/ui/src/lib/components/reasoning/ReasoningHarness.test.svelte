<!--
A Start field, then one Reasoning, with a link in its content. A test flips `streaming` with
`rerender`. `binding` picks how the parent holds `open`: not at all, in its own state, or through a
setter that refuses every change. `label` replaces the trigger's text, and `rm` sets `data-rm`
around it.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import * as Reasoning from './index.js';

	let {
		streaming = false,
		duration,
		auto,
		binding = 'none',
		open = $bindable(false),
		onOpenChange,
		locale,
		label,
		rm = false
	}: {
		streaming?: boolean;
		duration?: number;
		auto?: boolean;
		binding?: 'none' | 'state' | 'refuse';
		/** The parent's open state when `binding` is `state` or `refuse`. */
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		locale?: string;
		/** Text the trigger renders as its children. */
		label?: string;
		rm?: boolean;
	} = $props();
</script>

{#snippet parts()}
	{#if label === undefined}
		<Reasoning.Trigger data-testid="trigger" />
	{:else}
		<Reasoning.Trigger data-testid="trigger">{label}</Reasoning.Trigger>
	{/if}
	<Reasoning.Content data-testid="content">
		<p>The users table has 40 million rows, so the new column needs a default.</p>
		<p>
			Backfill in batches, as <a href="#guide" style="color: inherit">the migration guide</a> says.
		</p>
	</Reasoning.Content>
{/snippet}

<input aria-label="Start" />

<Config {locale}>
	<div
		data-rm={rm ? '' : undefined}
		style="inline-size: 480px; padding: 16px; background-color: var(--palta-color-surface-base)"
	>
		{#if binding === 'state'}
			<Reasoning.Root {streaming} {duration} {auto} bind:open {onOpenChange} data-testid="root">
				{@render parts()}
			</Reasoning.Root>
		{:else if binding === 'refuse'}
			<Reasoning.Root
				{streaming}
				{duration}
				{auto}
				bind:open={() => open, () => {}}
				{onOpenChange}
				data-testid="root"
			>
				{@render parts()}
			</Reasoning.Root>
		{:else}
			<Reasoning.Root {streaming} {duration} {auto} {onOpenChange} data-testid="root">
				{@render parts()}
			</Reasoning.Root>
		{/if}
	</div>
</Config>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
