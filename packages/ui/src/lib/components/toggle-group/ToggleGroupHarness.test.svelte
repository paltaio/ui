<script lang="ts">
	import { iconList, iconText, iconHistory } from '../../icons/index.js';
	import * as ToggleGroup from './index.js';

	let {
		type = 'multiple',
		value = $bindable(),
		onValueChange,
		disabled = false,
		disabledItem,
		removedItem,
		reversed = false,
		size,
		dir = 'ltr',
		icons = false,
		unnamedIcon = false,
		unnamedGroup = false,
		density = false,
		theme
	}: {
		type?: 'single' | 'multiple';
		/** A string under `type="single"`, a list otherwise. */
		value?: string | string[];
		onValueChange?: (value: string | string[]) => void;
		disabled?: boolean;
		/** The value of the item to disable. */
		disabledItem?: string;
		/** The value of the item to leave out. */
		removedItem?: string;
		/** Renders the items last to first, moving the same keyed nodes. */
		reversed?: boolean;
		size?: 'sm' | 'md';
		dir?: 'ltr' | 'rtl';
		/** Adds a toolbar of icon-only items. */
		icons?: boolean;
		/** Leaves the first icon-only item without a name. */
		unnamedIcon?: boolean;
		/** Leaves the event types toolbar without a name. */
		unnamedGroup?: boolean;
		/** Adds a Density toolbar, its items labeled by plain text with no count. */
		density?: boolean;
		theme?: string;
	} = $props();

	const items = [
		{ value: 'messages', label: 'Messages', count: 12 },
		{ value: 'tool calls', label: 'Tool calls', count: 48 },
		{ value: 'errors', label: 'Errors', count: 3 },
		{ value: 'approvals', label: 'Approvals', count: 2 }
	];

	const single = $derived(typeof value === 'string' ? value : undefined);
	const multiple = $derived(Array.isArray(value) ? value : []);
</script>

{#snippet events()}
	{#each (reversed ? items.toReversed() : items).filter((item) => item.value !== removedItem) as item (item.value)}
		<ToggleGroup.Item value={item.value} disabled={item.value === disabledItem}>
			<span>{item.label}</span>
			{item.count}
		</ToggleGroup.Item>
	{/each}
{/snippet}

<input aria-label="Start" />

<div
	data-theme={theme}
	{dir}
	style="display: grid; gap: 16px; justify-items: start; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	{#if type === 'single'}
		<ToggleGroup.Root
			type="single"
			bind:value={() => single, (next) => (value = next)}
			{onValueChange}
			{disabled}
			{size}
			aria-label={unnamedGroup ? undefined : 'Event types'}
			data-testid="root"
		>
			{@render events()}
		</ToggleGroup.Root>
	{:else}
		<!-- An inline handler, so svelte-check fails when a Root without a type leaves its parameter untyped. -->
		<ToggleGroup.Root
			bind:value={() => multiple, (next) => (value = next)}
			onValueChange={(next) => onValueChange?.(next)}
			{disabled}
			{size}
			aria-label={unnamedGroup ? undefined : 'Event types'}
			data-testid="root"
		>
			{@render events()}
		</ToggleGroup.Root>
	{/if}
	{#if icons}
		<ToggleGroup.Root value={['wrap']} {size} aria-label="Log view">
			<ToggleGroup.Item
				value="wrap"
				icon={iconText}
				aria-label={unnamedIcon ? undefined : 'Wrap lines'}
			/>
			<ToggleGroup.Item value="timestamps" icon={iconHistory} aria-label="Show timestamps" />
			<ToggleGroup.Item value="numbers" icon={iconList} aria-label="Show line numbers" />
		</ToggleGroup.Root>
	{/if}
	{#if density}
		<ToggleGroup.Root {size} aria-label="Density">
			<ToggleGroup.Item value="compact">Compact</ToggleGroup.Item>
			<ToggleGroup.Item value="comfortable">Comfortable</ToggleGroup.Item>
		</ToggleGroup.Root>
	{/if}
	<p data-testid="value">{typeof value === 'string' ? value : multiple.join(',')}</p>
</div>

<button type="button" class="plain">After</button>

<style>
	/* An unstyled button takes the engine's system colors, which fail the contrast check in WebKit. */
	.plain {
		color: inherit;
		background: none;
	}
</style>
