<script lang="ts">
	import { iconLayers, iconList, iconText } from '../../icons/index.js';
	import Field from '../field/Field.svelte';
	import * as RadioGroup from './index.js';

	let {
		value = $bindable(),
		size,
		orientation,
		error,
		disabledItem,
		unnamed = false,
		theme
	}: {
		value?: string;
		size?: 'sm' | 'md';
		orientation?: 'horizontal' | 'vertical';
		error?: string;
		/** The value of the item to disable. */
		disabledItem?: string;
		/** Leaves the first icon-only item without a name. */
		unnamed?: boolean;
		theme?: string;
	} = $props();
</script>

<div
	data-theme={theme}
	style="display: grid; gap: 16px; justify-items: start; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Field label="Layout" {error}>
		{#snippet child({ props })}
			<RadioGroup.Root
				{...props}
				variant="segmented"
				{size}
				{orientation}
				bind:value
				data-testid="layout"
			>
				<RadioGroup.Item value="list" icon={iconList} disabled={disabledItem === 'list'}>
					List
				</RadioGroup.Item>
				<RadioGroup.Item value="board" icon={iconLayers} disabled={disabledItem === 'board'}>
					Board
				</RadioGroup.Item>
				<RadioGroup.Item value="table" disabled={disabledItem === 'table'}>Table</RadioGroup.Item>
			</RadioGroup.Root>
		{/snippet}
	</Field>
	<RadioGroup.Root variant="segmented" {size} value="start" aria-label="Alignment">
		<RadioGroup.Item
			value="start"
			icon={iconText}
			aria-label={unnamed ? undefined : 'Align start'}
		/>
		<RadioGroup.Item value="center" icon={iconList} aria-label="Center" />
		<RadioGroup.Item value="end" icon={iconLayers} aria-label="Align end" />
	</RadioGroup.Root>
</div>
