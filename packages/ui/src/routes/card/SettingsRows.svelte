<!-- The `Card.Row`s of one settings group, rendered with no element around them. -->
<script lang="ts">
	import { Button, Card, Select, Switch } from '#lib';

	interface Option {
		value: string;
		label: string;
	}

	let { group }: { group: 'runs' | 'notifications' | 'server' | 'account' } = $props();

	const timeouts = [
		{ value: '15m', label: '15 minutes' },
		{ value: '1h', label: '1 hour' },
		{ value: '6h', label: '6 hours' }
	];
	const retries = [
		{ value: 'none', label: 'None' },
		{ value: 'once', label: 'Once' },
		{ value: 'twice', label: 'Twice' }
	];
	const targets = [
		{ value: 'email', label: 'Email' },
		{ value: 'webhook', label: 'Webhook' },
		{ value: 'both', label: 'Both' }
	];

	const settings = $state({
		timeout: '1h',
		retry: 'once',
		keep: true,
		failed: true,
		offline: false,
		target: 'email'
	});
</script>

{#snippet options(items: Option[])}
	<Select.Content>
		{#each items as item (item.value)}
			<Select.Item value={item.value}>{item.label}</Select.Item>
		{/each}
	</Select.Content>
{/snippet}

{#if group === 'runs'}
	<Card.Row title="Timeout" description="A run past it is stopped.">
		{#snippet control({ props })}
			<Select.Root items={timeouts} bind:value={settings.timeout}>
				<Select.Trigger {...props} size="sm" />
				{@render options(timeouts)}
			</Select.Root>
		{/snippet}
	</Card.Row>
	<Card.Row title="Retries">
		{#snippet control({ props })}
			<Select.Root items={retries} bind:value={settings.retry}>
				<Select.Trigger {...props} size="sm" />
				{@render options(retries)}
			</Select.Root>
		{/snippet}
	</Card.Row>
	<Card.Row title="Keep failed runs" description="Their logs and files stay until you delete them.">
		{#snippet control({ props })}<Switch {...props} bind:checked={settings.keep} />{/snippet}
	</Card.Row>
{:else if group === 'notifications'}
	<Card.Row title="Run failed">
		{#snippet control({ props })}<Switch {...props} bind:checked={settings.failed} />{/snippet}
	</Card.Row>
	<Card.Row title="Worker offline">
		{#snippet control({ props })}<Switch {...props} bind:checked={settings.offline} />{/snippet}
	</Card.Row>
	<Card.Row title="Send to">
		{#snippet control({ props })}
			<Select.Root items={targets} bind:value={settings.target}>
				<Select.Trigger {...props} size="sm" />
				{@render options(targets)}
			</Select.Root>
		{/snippet}
	</Card.Row>
{:else if group === 'server'}
	<Card.Row title="Address" href="#address" value="server.example.net:8443" />
	<Card.Row
		title="Workers"
		description="Machines that run browsers and scripts."
		href="#workers"
		value="3 online"
	/>
	<Card.Row title="API keys" href="#api-keys" value="2 active" />
{:else}
	<Card.Row title="Members" href="#members" value="4" />
	<Card.Row
		title="Sign out of every device"
		description="Every browser and phone signed in as you."
	>
		{#snippet action({ props })}
			<Button {...props} size="sm" aria-label="Sign out of every device">Sign out</Button>
		{/snippet}
	</Card.Row>
{/if}
