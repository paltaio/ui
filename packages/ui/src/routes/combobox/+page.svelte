<script lang="ts">
	import { Button, Card, Combobox, Field, Icon, Select, Spinner } from '#lib';
	import { iconChip, iconGpu, iconRam, iconStorage } from '#lib/icons/index.js';
	import { fold } from '#lib/overlay/list.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import MultipleExamples from './MultipleExamples.svelte';

	const countries = [
		{ value: 'ax', label: 'Åland Islands' },
		{ value: 'ar', label: 'Argentina' },
		{ value: 'au', label: 'Australia' },
		{ value: 'br', label: 'Brazil' },
		{ value: 'ca', label: 'Canada' },
		{ value: 'cl', label: 'Chile' },
		{ value: 'ci', label: "Côte d'Ivoire" },
		{ value: 'cw', label: 'Curaçao' },
		{ value: 'de', label: 'Germany' },
		{ value: 'in', label: 'India' },
		{ value: 'jp', label: 'Japan' },
		{ value: 'ke', label: 'Kenya' },
		{ value: 'mx', label: 'Mexico' },
		{ value: 'nl', label: 'Netherlands' },
		{ value: 'nz', label: 'New Zealand' },
		{ value: 'no', label: 'Norway' },
		{ value: 're', label: 'Réunion' },
		{ value: 'st', label: 'São Tomé and Príncipe' },
		{ value: 'sg', label: 'Singapore' },
		{ value: 'es', label: 'Spain' },
		{ value: 'tr', label: 'Türkiye' },
		{ value: 'gb', label: 'United Kingdom' },
		{ value: 'us', label: 'United States' },
		{ value: 'uy', label: 'Uruguay' }
	];
	let country = $state('');
	const countryLabel = $derived(countries.find(({ value }) => value === country)?.label);

	const areas = [
		{
			name: 'Europe',
			zones: [
				{ value: 'Europe/Lisbon', label: 'Lisbon' },
				{ value: 'Europe/Madrid', label: 'Madrid' },
				{ value: 'Europe/Zurich', label: 'Zürich' },
				{ value: 'Europe/Warsaw', label: 'Warsaw' },
				{ value: 'Europe/Helsinki', label: 'Helsinki' }
			]
		},
		{
			name: 'Americas',
			zones: [
				{ value: 'America/Vancouver', label: 'Vancouver' },
				{ value: 'America/Mexico_City', label: 'Mexico City' },
				{ value: 'America/New_York', label: 'New York' },
				{ value: 'America/Bogota', label: 'Bogotá' },
				{ value: 'America/Sao_Paulo', label: 'São Paulo' }
			]
		},
		{
			name: 'Asia Pacific',
			zones: [
				{ value: 'Asia/Kolkata', label: 'Kolkata' },
				{ value: 'Asia/Singapore', label: 'Singapore' },
				{ value: 'Asia/Tokyo', label: 'Tokyo' },
				{ value: 'Australia/Sydney', label: 'Sydney' },
				{ value: 'Pacific/Auckland', label: 'Auckland' }
			]
		}
	];
	const zones = areas.flatMap((area) => area.zones);

	const types = [
		{ value: 'general-s', label: 'General small', icon: iconChip, detail: '2 vCPU, 8 GB' },
		{ value: 'general-m', label: 'General medium', icon: iconChip, detail: '4 vCPU, 16 GB' },
		{ value: 'general-l', label: 'General large', icon: iconChip, detail: '8 vCPU, 32 GB' },
		{ value: 'memory-m', label: 'Memory medium', icon: iconRam, detail: '4 vCPU, 32 GB' },
		{ value: 'memory-l', label: 'Memory large', icon: iconRam, detail: '8 vCPU, 64 GB' },
		{ value: 'storage-l', label: 'Storage large', icon: iconStorage, detail: '8 vCPU, 4 TB' },
		{ value: 'gpu-1', label: 'GPU single', icon: iconGpu, detail: '8 vCPU, 1 GPU' },
		{ value: 'gpu-4', label: 'GPU quad', icon: iconGpu, detail: '32 vCPU, 4 GPU' }
	];

	const roles = ['web', 'api', 'db', 'cache', 'queue', 'batch'];
	const regions = ['eu-west', 'eu-central', 'us-east', 'us-west', 'ap-south', 'ap-east'];
	const hosts = roles.flatMap((role) =>
		regions.flatMap((region) =>
			Array.from({ length: 10 }, (_, index) => {
				const name = `${role}-${region}-${String(index + 1).padStart(2, '0')}`;
				return { value: name, label: name };
			})
		)
	);

	const members = [
		'Aoife Byrne',
		'Björn Ågren',
		'Chloé Lefèvre',
		'Elif Kaya',
		'Fatima Benali',
		'Hana Kobayashi',
		'Iñaki Etxeberria',
		'Kenji Watanabe',
		'Kwame Mensah',
		'Lucía Fernández',
		'Mateus Ribeiro',
		'Mehmet Öztürk',
		'Ngozi Okafor',
		'Ondřej Novák',
		'Priya Raman',
		'Rahul Mehta',
		'Søren Holm',
		'Thảo Nguyễn',
		'Tomás Ortega',
		'Zoë Achterberg'
	].map((name, index) => ({
		value: `m${index + 1}`,
		label: name,
		team: ['Platform', 'Billing', 'Support', 'Security'][index % 4]
	}));
	let owner = $state('');
	const ownerLabel = $derived(members.find(({ value }) => value === owner)?.label);
	let ownerText = $state('');
	let results: typeof members = $state.raw([]);
	let loading = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	/** Answers like a server would: the first members whose name contains the text, after a delay. */
	function search(text: string) {
		clearTimeout(timer);
		const query = fold(text.trim());
		if (!query) {
			loading = false;
			results = [];
			return;
		}
		loading = true;
		timer = setTimeout(() => {
			results = members.filter((member) => fold(member.label).includes(query)).slice(0, 6);
			loading = false;
		}, 600);
	}

	$effect(() => () => clearTimeout(timer));

	const full = 'ap-south';
	let replica = $state(full);
	const replicaError = $derived(
		replica === full
			? 'ap-south has no capacity left. Pick another region.'
			: replica === ''
				? 'Pick a region for the replica.'
				: undefined
	);
	const regionItems = regions.map((region) => ({ value: region, label: region }));

	const rows = [
		{ size: 'sm', name: 'worker', label: 'Worker host', role: 'Worker role' },
		{ size: 'md', name: 'database', label: 'Database host', role: 'Database role' }
	] as const;
	const hostRoles = [
		{ value: 'primary', label: 'Primary' },
		{ value: 'replica', label: 'Replica' }
	];

	let submitted = $state('');

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		submitted = [...data].map(([key, value]) => `${key}=${String(value)}`).join('&');
	}
</script>

<ComponentPage name="Combobox" imports={['Combobox', 'Field']}>
	<Example title="Basic">
		<div class="column">
			<Field label="Country">
				{#snippet child({ props })}
					<Combobox.Root bind:value={country} name="country">
						<Combobox.Input {...props} placeholder="Search countries" />
						<Combobox.Content>
							{#each countries as item (item.value)}
								<Combobox.Item value={item.value}>{item.label}</Combobox.Item>
							{/each}
							<Combobox.Empty>No country matches.</Combobox.Empty>
						</Combobox.Content>
					</Combobox.Root>
				{/snippet}
			</Field>
			<p class="status" role="status">
				{countryLabel ? `Invoices go to ${countryLabel}.` : 'No country yet.'}
			</p>
		</div>
	</Example>

	<Example title="Groups">
		<div class="column">
			<Field label="Time zone">
				{#snippet child({ props })}
					<Combobox.Root value="Europe/Zurich" items={zones} name="timezone">
						<Combobox.Input {...props} placeholder="Search cities" />
						<Combobox.Content>
							{#each areas as area, index (area.name)}
								{#if index > 0}<Combobox.Separator />{/if}
								<Combobox.Group>
									<Combobox.Label>{area.name}</Combobox.Label>
									{#each area.zones as zone (zone.value)}
										<Combobox.Item value={zone.value}>{zone.label}</Combobox.Item>
									{/each}
								</Combobox.Group>
							{/each}
							<Combobox.Empty>No city matches.</Combobox.Empty>
						</Combobox.Content>
					</Combobox.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Icons and details">
		<div class="column">
			<Field label="Instance type">
				{#snippet child({ props })}
					<Combobox.Root value="general-m" items={types} name="type">
						<Combobox.Input {...props} />
						<Combobox.Content>
							{#each types as type (type.value)}
								<Combobox.Item value={type.value} label={type.label} detail={type.detail}>
									<Icon icon={type.icon} />{type.label}
								</Combobox.Item>
							{/each}
							<Combobox.Empty>No instance type matches.</Combobox.Empty>
						</Combobox.Content>
					</Combobox.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Long list">
		<div class="column">
			<Field label="Host" description={`${hosts.length} hosts in ${regions.length} regions.`}>
				{#snippet child({ props })}
					<Combobox.Root value="db-eu-west-04" items={hosts} name="host">
						<Combobox.Input {...props} placeholder="Search hosts" />
						<Combobox.Content>
							{#each hosts as host (host.value)}
								<Combobox.Item value={host.value}>{host.label}</Combobox.Item>
							{/each}
							<Combobox.Empty>No host matches.</Combobox.Empty>
						</Combobox.Content>
					</Combobox.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Results from a server">
		<div class="column">
			<Field label="Owner" description="Searches members as you type.">
				{#snippet child({ props })}
					<Combobox.Root
						bind:value={owner}
						bind:inputValue={ownerText}
						onInputValueChange={search}
						filter={false}
						name="owner"
					>
						<Combobox.Input {...props} placeholder="Search members" />
						<Combobox.Content>
							{#if loading}
								<Combobox.Empty><Spinner aria-hidden="true" />Searching</Combobox.Empty>
							{:else}
								{#each results as member (member.value)}
									<Combobox.Item value={member.value} label={member.label} detail={member.team}>
										{member.label}
									</Combobox.Item>
								{/each}
								<Combobox.Empty>
									{ownerText.trim() ? 'No member matches.' : 'Type a name to search.'}
								</Combobox.Empty>
							{/if}
						</Combobox.Content>
					</Combobox.Root>
				{/snippet}
			</Field>
			<p class="status" role="status">
				{ownerLabel ? `${ownerLabel} owns the project.` : 'No owner yet.'}
			</p>
		</div>
	</Example>

	<Example title="Error in a field">
		<div class="column">
			<Field label="Replica region" error={replicaError}>
				{#snippet child({ props })}
					<Combobox.Root bind:value={replica} items={regionItems} name="replica-region">
						<Combobox.Input {...props} placeholder="Search regions" />
						<Combobox.Content>
							{#each regionItems as item (item.value)}
								<Combobox.Item value={item.value}>{item.label}</Combobox.Item>
							{/each}
							<Combobox.Empty>No region matches.</Combobox.Empty>
						</Combobox.Content>
					</Combobox.Root>
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Form">
		<form class="column" {onsubmit} onreset={() => (submitted = '')}>
			<Card.Root>
				<Card.Section>
					<div class="fields">
						<Field label="Country" required>
							{#snippet child({ props })}
								<Combobox.Root name="billing-country">
									<Combobox.Input {...props} placeholder="Search countries" />
									<Combobox.Content>
										{#each countries as item (item.value)}
											<Combobox.Item value={item.value}>{item.label}</Combobox.Item>
										{/each}
										<Combobox.Empty>No country matches.</Combobox.Empty>
									</Combobox.Content>
								</Combobox.Root>
							{/snippet}
						</Field>
						<Field label="Time zone" description="Reports are sent at 08:00 in this zone.">
							{#snippet child({ props })}
								<Combobox.Root value="Europe/Lisbon" items={zones} name="report-timezone">
									<Combobox.Input {...props} />
									<Combobox.Content>
										{#each zones as zone (zone.value)}
											<Combobox.Item value={zone.value}>{zone.label}</Combobox.Item>
										{/each}
										<Combobox.Empty>No city matches.</Combobox.Empty>
									</Combobox.Content>
								</Combobox.Root>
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

	<Example title="Sizes next to Select and Button">
		<div class="column wide">
			{#each rows as row (row.size)}
				<Field label={row.label}>
					{#snippet child({ props })}
						<div class="row">
							<Combobox.Root items={hosts} name={`${row.name}-host`}>
								<Combobox.Input {...props} size={row.size} placeholder="Search" />
								<Combobox.Content>
									{#each hosts as host (host.value)}
										<Combobox.Item value={host.value}>{host.label}</Combobox.Item>
									{/each}
									<Combobox.Empty>No host matches.</Combobox.Empty>
								</Combobox.Content>
							</Combobox.Root>
							<Select.Root value="primary" items={hostRoles} name={`${row.name}-role`}>
								<Select.Trigger size={row.size} aria-label={row.role} />
								<Select.Content>
									{#each hostRoles as item (item.value)}
										<Select.Item value={item.value}>{item.label}</Select.Item>
									{/each}
								</Select.Content>
							</Select.Root>
							<Button size={row.size}>Add</Button>
						</div>
					{/snippet}
				</Field>
			{/each}
		</div>
	</Example>

	<MultipleExamples {hosts} />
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
		inline-size: min(100%, 28rem);
	}

	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 7rem auto;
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
