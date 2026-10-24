<script lang="ts">
	import { Toggle, Tooltip } from '#lib';
	import { iconFilter, iconPin } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	let waiting = $state(false);
	let pinned = $state(true);
</script>

<ComponentPage name="Toggle">
	<Example title="Filter">
		<Toggle bind:pressed={waiting} size="sm" icon={iconFilter}><span>Waiting on you</span>4</Toggle>
	</Example>

	<Example title="Variants">
		<div class="column">
			{#each ['sm', 'md'] as const as size (size)}
				<div class="row">
					{#each ['ghost', 'soft'] as const as variant (variant)}
						<Toggle {variant} {size}>Wrap lines</Toggle>
						<Toggle {variant} {size} pressed>Wrap lines</Toggle>
					{/each}
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Icon-only with a tooltip">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Toggle
						{...props}
						bind:pressed={pinned}
						variant="ghost"
						icon={iconPin}
						aria-label="Pin"
					/>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>Pin</Tooltip.Content>
		</Tooltip.Root>
	</Example>

	<Example title="Disabled">
		<Toggle disabled>Wrap lines</Toggle>
		<Toggle disabled pressed>Wrap lines</Toggle>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-3);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3);
	}
</style>
