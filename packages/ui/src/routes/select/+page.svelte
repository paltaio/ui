<script lang="ts">
	import { Button, Card, Field, Icon, Input, Select } from '#lib';
	import { iconChip, iconGpu, iconRam } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const regions = [
		{ value: 'eu-west', label: 'eu-west' },
		{ value: 'eu-central', label: 'eu-central' },
		{ value: 'us-east', label: 'us-east' },
		{ value: 'us-west', label: 'us-west' },
		{ value: 'ap-south', label: 'ap-south' }
	];
	let region = $state('');

	const sizes = ['Small', 'Medium', 'Large'];
	const rows = [
		{ size: 'sm', name: 'worker', label: 'Worker size', count: 'Worker count' },
		{ size: 'md', name: 'database', label: 'Database size', count: 'Database count' }
	] as const;

	const statuses = [
		{ value: 'all', label: 'All statuses' },
		{ value: 'running', label: 'Running' },
		{ value: 'stopped', label: 'Stopped' }
	];
	let status = $state('all');

	const orders = [
		{ value: 'name', label: 'Name' },
		{ value: 'created', label: 'Newest first' },
		{ value: 'region', label: 'Region' }
	];
	let order = $state('created');

	const areas = [
		{ name: 'Europe', cities: ['Amsterdam', 'Frankfurt', 'Helsinki'] },
		{ name: 'Americas', cities: ['Montreal', 'New York', 'São Paulo'] },
		{ name: 'Asia Pacific', cities: ['Mumbai', 'Singapore', 'Sydney'] }
	];

	const types = [
		{ value: 'general', label: 'General', icon: iconChip, detail: '2 vCPU, 8 GB' },
		{ value: 'memory', label: 'Memory', icon: iconRam, detail: '2 vCPU, 16 GB' },
		{ value: 'gpu', label: 'GPU', icon: iconGpu, detail: '8 vCPU, 1 GPU' }
	];

	const windows = [
		{ value: 'sun-night', label: 'Sunday 02:00 to 04:00' },
		{ value: 'sat-night', label: 'Saturday 22:00 to 24:00' },
		{ value: 'weekday-noon', label: 'Weekdays 12:00 to 14:00', disabled: true },
		{ value: 'any-night', label: 'Any night' }
	];

	const full = 'ap-south';
	let placement = $state(full);
	const placementError = $derived(
		placement === full ? 'ap-south has no capacity left. Pick another region.' : undefined
	);

	const efforts = [
		{ value: 'low', label: 'Low' },
		{ value: 'medium', label: 'Medium' },
		{ value: 'high', label: 'High' }
	];
	let submitted = $state('');

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		submitted = [...data].map(([key, value]) => `${key}=${String(value)}`).join('&');
	}

	const days = Array.from({ length: 90 }, (_, index) => ({
		value: String(index + 1),
		label: index === 0 ? '1 day' : `${index + 1} days`
	}));
</script>

<ComponentPage name="Select" imports={['Field', 'Select']}>
	<Example title="Basic">
		<div class="column">
			<Field label="Region">
				{#snippet child({ props })}
					<Select.Root bind:value={region} name="region">
						<Select.Trigger {...props} placeholder="Pick a region" />
						<Select.Content>
							{#each regions as item (item.value)}
								<Select.Item value={item.value}>{item.label}</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
			<p class="status" role="status">{region ? `Hosts run in ${region}.` : 'No region yet.'}</p>
		</div>
	</Example>

	<Example title="Sizes next to Input and Button">
		<div class="column wide">
			{#each rows as row (row.size)}
				<Field label={row.label}>
					{#snippet child({ props })}
						<div class="row">
							<Select.Root value="Medium" name={`${row.name}-size`}>
								<Select.Trigger {...props} size={row.size} />
								<Select.Content>
									{#each sizes as value (value)}
										<Select.Item {value}>{value}</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
							<Input
								size={row.size}
								type="number"
								name={`${row.name}-count`}
								min={1}
								value={3}
								aria-label={row.count}
							/>
							<Button size={row.size}>Add</Button>
						</div>
					{/snippet}
				</Field>
			{/each}
		</div>
	</Example>

	<Example title="Ghost in a toolbar">
		<div class="toolbar">
			<h3>Hosts</h3>
			<Select.Root bind:value={status} items={statuses}>
				<Select.Trigger variant="ghost" size="sm" aria-label="Status" />
				<Select.Content>
					{#each statuses as item (item.value)}
						<Select.Item value={item.value}>{item.label}</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>
			<Select.Root bind:value={order} items={orders}>
				<Select.Trigger variant="ghost" size="sm" aria-label="Sort by" />
				<Select.Content>
					{#each orders as item (item.value)}
						<Select.Item value={item.value}>{item.label}</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>
			<span class="spacer"></span>
			<Button size="sm">New host</Button>
		</div>
	</Example>

	<Example title="Groups">
		<div class="column">
			<Field label="Location">
				{#snippet child({ props })}
					<Select.Root value="Frankfurt" name="location">
						<Select.Trigger {...props} />
						<Select.Content>
							{#each areas as area, index (area.name)}
								{#if index > 0}<Select.Separator />{/if}
								<Select.Group>
									<Select.Label>{area.name}</Select.Label>
									{#each area.cities as city (city)}
										<Select.Item value={city}>{city}</Select.Item>
									{/each}
								</Select.Group>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Icons and details">
		<div class="column">
			<Field label="Instance type">
				{#snippet child({ props })}
					<Select.Root value="general" items={types} name="type">
						<Select.Trigger {...props} />
						<Select.Content>
							{#each types as type (type.value)}
								<Select.Item value={type.value} detail={type.detail}>
									<Icon icon={type.icon} />{type.label}
								</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Disabled">
		<div class="column">
			<Field label="Update window" description="Weekday windows need a maintenance plan.">
				{#snippet child({ props })}
					<Select.Root value="sun-night" items={windows} name="window">
						<Select.Trigger {...props} />
						<Select.Content>
							{#each windows as item (item.value)}
								<Select.Item value={item.value} disabled={item.disabled}>{item.label}</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
			<Field label="Home region" description="Set when the project was created.">
				{#snippet child({ props })}
					<Select.Root value="eu-west" items={regions} name="home-region" disabled>
						<Select.Trigger {...props} />
						<Select.Content>
							{#each regions as item (item.value)}
								<Select.Item value={item.value}>{item.label}</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Error in a field">
		<div class="column">
			<Field label="Replica region" error={placementError}>
				{#snippet child({ props })}
					<Select.Root bind:value={placement} items={regions} name="replica-region">
						<Select.Trigger {...props} />
						<Select.Content>
							{#each regions as item (item.value)}
								<Select.Item value={item.value}>{item.label}</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Form">
		<form class="column" {onsubmit} onreset={() => (submitted = '')}>
			<Card.Root>
				<Card.Section>
					<div class="fields">
						<Field label="Region" required>
							{#snippet child({ props })}
								<Select.Root name="region">
									<Select.Trigger {...props} placeholder="Pick a region" />
									<Select.Content>
										{#each regions as item (item.value)}
											<Select.Item value={item.value}>{item.label}</Select.Item>
										{/each}
									</Select.Content>
								</Select.Root>
							{/snippet}
						</Field>
						<Field label="Effort" description="Higher effort takes longer per run.">
							{#snippet child({ props })}
								<Select.Root value="medium" items={efforts} name="effort">
									<Select.Trigger {...props} />
									<Select.Content>
										{#each efforts as item (item.value)}
											<Select.Item value={item.value}>{item.label}</Select.Item>
										{/each}
									</Select.Content>
								</Select.Root>
							{/snippet}
						</Field>
					</div>
				</Card.Section>
				<Card.Footer>
					<Button size="sm" type="reset">Reset</Button>
					<Button size="sm" type="submit" variant="primary">Save</Button>
				</Card.Footer>
			</Card.Root>
			<p class="status" role="status">
				{#if submitted}Submitted <code>{submitted}</code>{/if}
			</p>
		</form>
	</Example>

	<Example title="Long list">
		<div class="column">
			<Field label="Keep snapshots for">
				{#snippet child({ props })}
					<Select.Root value="30" items={days} name="retention">
						<Select.Trigger {...props} />
						<Select.Content>
							{#each days as day (day.value)}
								<Select.Item value={day.value}>{day.label}</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				{/snippet}
			</Field>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 20rem);
	}

	.fields {
		display: grid;
		gap: var(--palta-space-4);
	}

	.wide {
		inline-size: min(100%, 24rem);
	}

	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 5rem auto;
		gap: var(--palta-space-2);
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: var(--palta-space-1);
		inline-size: 100%;
	}

	h3 {
		margin: 0 var(--palta-space-2) 0 0;
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-medium);
	}

	.spacer {
		flex: 1;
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
