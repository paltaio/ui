<script lang="ts">
	import { Button, Field, RadioGroup } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const id = $props.id();

	const efforts = [
		{ value: 'low', label: 'Low', description: 'Fewer steps per run. Answers come back fastest.' },
		{ value: 'medium', label: 'Medium', description: 'A balance of time and depth.' },
		{
			value: 'high',
			label: 'High',
			description: 'Checks its own work before answering. Runs take several minutes.'
		}
	];
	let effort = $state('medium');

	const intervals = [
		{ value: '1m', label: '1 min' },
		{ value: '5m', label: '5 min' },
		{ value: '15m', label: '15 min' },
		{ value: '1h', label: '1 hour' }
	];
	let interval = $state('5m');

	const machines = [
		{ value: 'general', label: 'General, 2 vCPU and 8 GB' },
		{ value: 'memory', label: 'Memory, 2 vCPU and 16 GB' },
		{ value: 'gpu', label: 'GPU, 8 vCPU and 1 GPU', disabled: true }
	];

	let submitted = $state('');

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		submitted = [...data].map(([key, value]) => `${key}=${String(value)}`).join('&');
	}
</script>

<ComponentPage name="RadioGroup" imports={['Field', 'RadioGroup']} doc="radio-group">
	<Example title="With descriptions">
		<div class="column">
			<Field label="Effort">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} bind:value={effort} name="effort">
						{#each efforts as item (item.value)}
							<div class="option">
								<RadioGroup.Item
									value={item.value}
									id={`${id}-${item.value}`}
									aria-describedby={`${id}-${item.value}-description`}
								/>
								<label for={`${id}-${item.value}`}>{item.label}</label>
								<p id={`${id}-${item.value}-description`}>{item.description}</p>
							</div>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Horizontal">
		<div class="column">
			<Field label="Check every">
				{#snippet child({ props })}
					<RadioGroup.Root
						{...props}
						bind:value={interval}
						name="interval"
						orientation="horizontal"
					>
						{#each intervals as item (item.value)}
							<RadioGroup.Item value={item.value}>{item.label}</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Disabled">
		<div class="column">
			<Field label="Machine type" description="Your plan has no GPU quota.">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} value="general" name="machine">
						{#each machines as item (item.value)}
							<RadioGroup.Item value={item.value} disabled={item.disabled}>
								{item.label}
							</RadioGroup.Item>
						{/each}
					</RadioGroup.Root>
				{/snippet}
			</Field>
			<Field label="Region" description="Set when the project was created.">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} value="eu" name="region" disabled>
						<RadioGroup.Item value="eu">Europe</RadioGroup.Item>
						<RadioGroup.Item value="us">United States</RadioGroup.Item>
					</RadioGroup.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Form" align="start">
		<form class="column" {onsubmit} onreset={() => (submitted = '')}>
			<Field label="Backups" required>
				{#snippet child({ props })}
					<RadioGroup.Root {...props} name="backups">
						<RadioGroup.Item value="daily">Daily</RadioGroup.Item>
						<RadioGroup.Item value="weekly">Weekly</RadioGroup.Item>
						<RadioGroup.Item value="off">Off</RadioGroup.Item>
					</RadioGroup.Root>
				{/snippet}
			</Field>
			<Field label="Keep backups for">
				{#snippet child({ props })}
					<RadioGroup.Root {...props} value="30d" name="retention" orientation="horizontal">
						<RadioGroup.Item value="7d">7 days</RadioGroup.Item>
						<RadioGroup.Item value="30d">30 days</RadioGroup.Item>
						<RadioGroup.Item value="1y">1 year</RadioGroup.Item>
					</RadioGroup.Root>
				{/snippet}
			</Field>
			<div class="actions">
				<Button type="reset">Reset</Button>
				<Button type="submit" variant="primary">Save</Button>
			</div>
			<p class="status" role="status">
				{#if submitted}Submitted <code>{submitted}</code>{/if}
			</p>
		</form>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 22rem);
	}

	/* A radio before its label, with the description under the label. */
	.option {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		column-gap: var(--palta-space-2);
	}

	.option > :global(.palta-radio) {
		margin-block-start: calc((var(--palta-leading-small) - var(--palta-icon-md)) / 2);
	}

	.option > label {
		color: var(--palta-color-content-primary);
		cursor: pointer;
	}

	.option > p {
		grid-column: 2;
		margin: 0;
		color: var(--palta-color-content-tertiary);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}

	.status {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}

	code {
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		overflow-wrap: anywhere;
	}
</style>
