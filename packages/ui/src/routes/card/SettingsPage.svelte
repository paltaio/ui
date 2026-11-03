<!-- A settings page in the app's content pane: the page header over groups of settings. -->
<script lang="ts">
	import { Button, Card, PageHeader, Select, Switch } from '#lib';

	interface Option {
		value: string;
		label: string;
	}

	const models: Option[] = [
		{ value: 'large', label: 'Large' },
		{ value: 'balanced', label: 'Balanced' },
		{ value: 'fast', label: 'Fast' }
	];
	const efforts: Option[] = [
		{ value: 'low', label: 'Low' },
		{ value: 'medium', label: 'Medium' },
		{ value: 'high', label: 'High' },
		{ value: 'max', label: 'Max' }
	];
	const targets: Option[] = [
		{ value: 'all', label: 'Every device' },
		{ value: 'this', label: 'This device' },
		{ value: 'phone', label: 'Phone only' }
	];

	let model = $state('large');
	let effort = $state('high');
	let ask = $state(true);
	let waiting = $state(true);
	let failed = $state(false);
	let target = $state('all');
</script>

{#snippet options(items: Option[])}
	<Select.Content>
		{#each items as item (item.value)}
			<Select.Item value={item.value}>{item.label}</Select.Item>
		{/each}
	</Select.Content>
{/snippet}

<div class="frame">
	<div class="settings">
		<PageHeader
			title="Settings"
			heading={3}
			description="Defaults for new sessions on the home hub. Changes save as you make them."
		/>

		<div class="group">
			<h4>Sessions</h4>
			<Card.Root>
				<Card.Section padding="none">
					<Card.Row title="Default model" description="Used when a kit does not name one.">
						{#snippet control({ props })}
							<Select.Root items={models} bind:value={model}>
								<Select.Trigger {...props} size="sm" />
								{@render options(models)}
							</Select.Root>
						{/snippet}
					</Card.Row>
					<Card.Row
						title="Reasoning effort"
						description="Higher effort thinks longer before each reply."
					>
						{#snippet control({ props })}
							<Select.Root items={efforts} bind:value={effort}>
								<Select.Trigger {...props} size="sm" />
								{@render options(efforts)}
							</Select.Root>
						{/snippet}
					</Card.Row>
					<Card.Row
						title="Ask before running shell commands"
						description="Each command waits in the session until you allow or deny it."
					>
						{#snippet control({ props })}<Switch {...props} bind:checked={ask} />{/snippet}
					</Card.Row>
				</Card.Section>
			</Card.Root>
			<p class="note">A kit can override these for its own sessions.</p>
		</div>

		<div class="group">
			<h4>Notifications</h4>
			<Card.Root>
				<Card.Section padding="none">
					<Card.Row
						title="Sessions waiting on you"
						description="An approval or a question is pending."
					>
						{#snippet control({ props })}<Switch {...props} bind:checked={waiting} />{/snippet}
					</Card.Row>
					<Card.Row title="Failed turns" description="A turn ended with an error.">
						{#snippet control({ props })}<Switch {...props} bind:checked={failed} />{/snippet}
					</Card.Row>
					<Card.Row title="Send to">
						{#snippet control({ props })}
							<Select.Root items={targets} bind:value={target}>
								<Select.Trigger {...props} size="sm" />
								{@render options(targets)}
							</Select.Root>
						{/snippet}
					</Card.Row>
				</Card.Section>
			</Card.Root>
		</div>

		<div class="group">
			<h4>Hub</h4>
			<Card.Root>
				<Card.Section padding="none">
					<Card.Row title="Address" href="#address" value="hub.home.arpa:7443" />
					<Card.Row
						title="Daemons"
						description="Machines that run sessions for this hub."
						href="#daemons"
						value="3 paired"
					/>
					<Card.Row title="API keys" href="#keys" value="2 active" />
				</Card.Section>
			</Card.Root>
		</div>

		<div class="group">
			<h4>Account</h4>
			<Card.Root>
				<Card.Section padding="none">
					<Card.Row title="Devices" href="#devices" value="4 signed in" />
					<Card.Row
						title="Sign out of every device"
						description="Every browser and phone signed in as you."
					>
						{#snippet action({ props })}
							<Button {...props} size="sm" aria-label="Sign out of every device">Sign out</Button>
						{/snippet}
					</Card.Row>
				</Card.Section>
			</Card.Root>
		</div>
	</div>
</div>

<style>
	.frame {
		inline-size: 100%;
		padding: var(--palta-space-4) var(--palta-space-5) var(--palta-space-12);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: var(--palta-shadow-canvas);
	}

	.settings {
		--palta-page-header-inset: var(--palta-space-4);

		display: flex;
		flex-direction: column;
		gap: var(--palta-space-6);
		max-inline-size: 40rem;
		margin-inline: auto;
	}

	.group {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-2);
	}

	h4,
	.note {
		margin: 0;
		padding-inline: var(--palta-space-4);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	h4 {
		color: var(--palta-color-content-primary);
		font-weight: var(--palta-weight-strong);
	}

	.note {
		color: var(--palta-color-content-tertiary);
	}

	/* On paper the settings sit on the page itself, at its left edge. */
	:global([data-theme='paper']) .frame {
		padding: 0;
		background: none;
		box-shadow: none;
	}

	:global([data-theme='paper']) .settings {
		margin-inline: 0;
	}

	@media (width < 30rem) {
		.frame {
			padding-inline: var(--palta-space-3);
		}
	}
</style>
