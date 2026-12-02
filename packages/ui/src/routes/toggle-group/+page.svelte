<script lang="ts">
	import { Button, ToggleGroup, Tooltip } from '#lib';
	import { iconHistory, iconNumbers, iconWrap } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const types = [
		{ value: 'messages', label: 'Messages', count: 128 },
		{ value: 'tool-calls', label: 'Tool calls', count: 46 },
		{ value: 'errors', label: 'Errors', count: 3 },
		{ value: 'approvals', label: 'Approvals', count: 2 }
	];
	let shown = $state(['messages', 'errors']);
	const labels = $derived(shown.map((value) => types.find((type) => type.value === value)?.label));

	const views = [
		{ value: 'wrap', label: 'Wrap lines', icon: iconWrap },
		{ value: 'timestamps', label: 'Show timestamps', icon: iconHistory },
		{ value: 'numbers', label: 'Show line numbers', icon: iconNumbers }
	];

	const levels = [
		{ value: 'debug', label: 'Debug', disabled: true },
		{ value: 'info', label: 'Info' },
		{ value: 'warn', label: 'Warn' },
		{ value: 'error', label: 'Error' }
	];

	const states = [
		{ value: 'all', label: 'All' },
		{ value: 'pending', label: 'Pending' },
		{ value: 'sent', label: 'Sent' },
		{ value: 'failed', label: 'Failed' }
	];
	let delivery = $state('all');
</script>

<ComponentPage name="ToggleGroup" doc="toggle-group">
	<Example title="Event types">
		<div class="column">
			<ToggleGroup.Root bind:value={shown} size="sm" aria-label="Event types">
				{#each types as { value, label, count } (value)}
					<ToggleGroup.Item {value}><span>{label}</span>{count}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
			<p class="status">
				{#if labels.length}Showing {labels.join(', ')}{:else}Showing every event{/if}
			</p>
		</div>
	</Example>

	<Example title="Icon-only with tooltips">
		<ToggleGroup.Root value={['wrap']} aria-label="Log view">
			{#each views as { value, label, icon } (value)}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<ToggleGroup.Item {...props} {value} {icon} aria-label={label} />
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content>{label}</Tooltip.Content>
				</Tooltip.Root>
			{/each}
		</ToggleGroup.Root>
	</Example>

	<Example title="Disabled">
		<div class="column">
			<ToggleGroup.Root value={['warn', 'error']} size="sm" aria-label="Log levels">
				{#each levels as { value, label, disabled } (value)}
					<ToggleGroup.Item {value} {disabled}>{label}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
			<ToggleGroup.Root value={['errors']} size="sm" disabled aria-label="Event types, disabled">
				{#each types as { value, label, count } (value)}
					<ToggleGroup.Item {value}><span>{label}</span>{count}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>
	</Example>

	<Example title="Sizes next to buttons">
		<div class="column">
			{#each ['sm', 'md'] as const as size (size)}
				<div class="row">
					<ToggleGroup.Root value={['messages']} {size} aria-label={`Event types, ${size}`}>
						{#each types as { value, label, count } (value)}
							<ToggleGroup.Item {value}><span>{label}</span>{count}</ToggleGroup.Item>
						{/each}
					</ToggleGroup.Root>
					<Button {size}>Export</Button>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Narrow">
		<div class="narrow">
			<ToggleGroup.Root value={['messages', 'errors']} size="sm" aria-label="Event types, narrow">
				{#each types.slice(0, 3) as { value, label, count } (value)}
					<ToggleGroup.Item {value}><span>{label}</span>{count}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>
	</Example>

	<Example title="Right to left">
		<div class="column" dir="rtl">
			<ToggleGroup.Root value={['messages']} size="sm" aria-label="Event types, right to left">
				{#each types.slice(0, 3) as { value, label, count } (value)}
					<ToggleGroup.Item {value}><span>{label}</span>{count}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		</div>
	</Example>

	<Example title="Single choice">
		<div class="column">
			<ToggleGroup.Root type="single" bind:value={delivery} size="sm" aria-label="Delivery state">
				{#each states as { value, label } (value)}
					<ToggleGroup.Item {value}>{label}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
			<p class="status">Showing {delivery} deliveries</p>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		justify-items: start;
		gap: var(--palta-space-3);
		min-inline-size: 0;
		max-inline-size: 100%;
	}

	.row {
		display: flex;
		align-items: center;
		gap: var(--palta-space-3);
		min-inline-size: 0;
		max-inline-size: 100%;
	}

	.narrow {
		inline-size: 220px;
		max-inline-size: 100%;
	}

	.status {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
