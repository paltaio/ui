<!--
@component
The examples of a combobox with `multiple`.
-->
<script lang="ts">
	import { Button, Combobox, Dialog, Field } from '#lib';
	import Example from '../Example.svelte';

	interface Props {
		/** The generated hosts of the long list, as items. */
		hosts: readonly { value: string; label: string }[];
	}

	let { hosts }: Props = $props();

	const airports = [
		{ value: 'AKL', label: 'Auckland' },
		{ value: 'BOG', label: 'Bogotá' },
		{ value: 'CUN', label: 'Cancún' },
		{ value: 'ORD', label: "Chicago O'Hare" },
		{ value: 'DUS', label: 'Düsseldorf' },
		{ value: 'IST', label: 'Istanbul' },
		{ value: 'KRK', label: 'Kraków' },
		{ value: 'LIS', label: 'Lisbon' },
		{ value: 'MAD', label: 'Madrid' },
		{ value: 'AGP', label: 'Málaga' },
		{ value: 'MDE', label: 'Medellín' },
		{ value: 'MEX', label: 'Mexico City' },
		{ value: 'YUL', label: 'Montréal' },
		{ value: 'NBO', label: 'Nairobi' },
		{ value: 'KEF', label: 'Reykjavík' },
		{ value: 'SCQ', label: 'Santiago de Compostela Rosalía de Castro' },
		{ value: 'GRU', label: 'São Paulo Guarulhos' },
		{ value: 'ICN', label: 'Seoul Incheon' },
		{ value: 'SIN', label: 'Singapore' },
		{ value: 'SYD', label: 'Sydney' },
		{ value: 'HND', label: 'Tokyo Haneda' },
		{ value: 'NRT', label: 'Tokyo Narita' },
		{ value: 'YYZ', label: 'Toronto Pearson' },
		{ value: 'ZRH', label: 'Zürich' }
	];
	const stopsText = (codes: string[]) => codes.join(', ') || 'No stops yet.';

	let stops: string[] = $state([]);
	let savedRoute = $state(['TXL', 'LIS', 'SCQ']);
	let manyHosts = $state([
		'web-eu-west-01',
		'web-eu-west-02',
		'api-eu-central-03',
		'api-us-east-01',
		'db-us-west-07',
		'cache-ap-south-02',
		'queue-ap-east-05',
		'batch-eu-west-10'
	]);
	let planStops: string[] = $state([]);
	let lockedRoute = $state(['MAD', 'AGP']);
	let route = $state(['BOG']);
	const routeError = $derived(route.length < 2 ? 'Add at least two stops.' : undefined);
	const sizeRows = [
		{ size: 'sm', label: 'Outbound stops' },
		{ size: 'md', label: 'Return stops' }
	] as const;
	const sizedStops = $state({ sm: ['SIN', 'SYD'], md: ['LIS', 'MAD'] });
</script>

{#snippet airportItems()}
	{#each airports as airport (airport.value)}
		<Combobox.Item
			value={airport.value}
			label={airport.label}
			detail={airport.value}
			keywords={[airport.value]}
		/>
	{/each}
	<Combobox.Empty>No airport matches.</Combobox.Empty>
{/snippet}

<Example title="Multiple values">
	<div class="column">
		<Field label="Stops" description="In travel order.">
			{#snippet child({ props })}
				<Combobox.Root multiple bind:value={stops}>
					<Combobox.Input {...props} placeholder="Add a stop" />
					<Combobox.Content>{@render airportItems()}</Combobox.Content>
				</Combobox.Root>
			{/snippet}
		</Field>
		<p class="status" role="status">{stopsText(stops)}</p>
	</div>
</Example>

<Example title="Saved values">
	<div class="column narrow">
		<Field label="Saved route">
			{#snippet child({ props })}
				<Combobox.Root multiple bind:value={savedRoute} items={airports}>
					<Combobox.Input {...props} placeholder="Add a stop" />
					<Combobox.Content>{@render airportItems()}</Combobox.Content>
				</Combobox.Root>
			{/snippet}
		</Field>
		<p class="status" role="status">{stopsText(savedRoute)}</p>
	</div>
</Example>

<Example title="Many values">
	<div class="column">
		<Field label="Hosts">
			{#snippet child({ props })}
				<Combobox.Root multiple bind:value={manyHosts} items={hosts}>
					<Combobox.Input {...props} placeholder="Add a host" />
					<Combobox.Content>
						{#each hosts as host (host.value)}
							<Combobox.Item value={host.value}>{host.label}</Combobox.Item>
						{/each}
						<Combobox.Empty>No host matches.</Combobox.Empty>
					</Combobox.Content>
				</Combobox.Root>
			{/snippet}
		</Field>
		<p class="status" role="status">{manyHosts.join(', ') || 'No hosts yet.'}</p>
	</div>
</Example>

<Example title="In a dialog">
	<div class="column">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Plan a route</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Title>Plan a route</Dialog.Title>
				<div class="column">
					<Field label="Stops" description="In travel order.">
						{#snippet child({ props })}
							<Combobox.Root multiple bind:value={planStops} items={airports}>
								<Combobox.Input {...props} placeholder="Add a stop" />
								<Combobox.Content>{@render airportItems()}</Combobox.Content>
							</Combobox.Root>
						{/snippet}
					</Field>
					<div class="actions">
						<Dialog.Close>
							{#snippet child({ props })}
								<Button {...props} variant="primary">Save</Button>
							{/snippet}
						</Dialog.Close>
					</div>
				</div>
			</Dialog.Content>
		</Dialog.Root>
		<p class="status" role="status">{stopsText(planStops)}</p>
	</div>
</Example>

<Example title="Disabled and invalid" align="start">
	<div class="column">
		<Field label="Locked route">
			{#snippet child({ props })}
				<Combobox.Root multiple bind:value={lockedRoute} items={airports} disabled>
					<Combobox.Input {...props} />
					<Combobox.Content>{@render airportItems()}</Combobox.Content>
				</Combobox.Root>
			{/snippet}
		</Field>
		<p class="status" role="status">{stopsText(lockedRoute)}</p>
		<Field label="Route" error={routeError}>
			{#snippet child({ props })}
				<Combobox.Root multiple bind:value={route} items={airports}>
					<Combobox.Input {...props} placeholder="Add a stop" />
					<Combobox.Content>{@render airportItems()}</Combobox.Content>
				</Combobox.Root>
			{/snippet}
		</Field>
		<p class="status" role="status">{stopsText(route)}</p>
	</div>
</Example>

<Example title="Multiple sizes">
	<div class="column wide">
		{#each sizeRows as row (row.size)}
			<Field label={row.label}>
				{#snippet child({ props })}
					<div class="sized">
						<Combobox.Root multiple bind:value={sizedStops[row.size]} items={airports}>
							<Combobox.Input {...props} size={row.size} placeholder="Add a stop" />
							<Combobox.Content>{@render airportItems()}</Combobox.Content>
						</Combobox.Root>
						<Button size={row.size}>Save</Button>
					</div>
				{/snippet}
			</Field>
			<p class="status" role="status">{stopsText(sizedStops[row.size])}</p>
		{/each}
	</div>
</Example>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 20rem);
	}

	.wide {
		inline-size: min(100%, 28rem);
	}

	.narrow {
		inline-size: min(100%, 14rem);
	}

	.sized {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: start;
		gap: var(--palta-space-2);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
	}

	.status {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}
</style>
