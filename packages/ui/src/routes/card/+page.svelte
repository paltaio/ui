<script lang="ts">
	import {
		Button,
		Card,
		Config,
		Field,
		Input,
		ListRow,
		ListRowList,
		RadioGroup,
		Switch
	} from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import FlatCards from './FlatCards.svelte';
	import SettingsPage from './SettingsPage.svelte';
	import SettingsRows from './SettingsRows.svelte';
	import VariantPage from './VariantPage.svelte';

	const daemons = [
		{
			id: 'build-01',
			status: 'success',
			label: 'Online',
			meta: '4 sessions',
			description: 'Linux, x86-64'
		},
		{
			id: 'build-02',
			status: 'success',
			label: 'Online',
			meta: '1 session',
			description: 'Linux, arm64'
		},
		{
			id: 'mac-studio',
			status: 'warning',
			label: 'Update ready',
			meta: 'Idle',
			description: 'macOS 26'
		},
		{
			id: 'runner-eu-west',
			status: 'danger',
			label: 'Offline',
			meta: '2 hours ago',
			description: 'Linux, x86-64'
		}
	] as const;

	let hubName = $state('home');
	let telemetry = $state(false);
	let keep = $state(true);
	let sandbox = $state(true);
	let approvals = $state('writes');
</script>

{#snippet form()}
	<form class="fill" onsubmit={(event) => event.preventDefault()}>
		<Card.Root>
			<Card.Header>
				<Card.Title level={3}>Hub name</Card.Title>
				<Card.Description>Shown on every device you pair with this hub.</Card.Description>
			</Card.Header>
			<Card.Section>
				<Field label="Name" description="Up to 32 characters.">
					{#snippet child({ props })}<Input {...props} size="sm" bind:value={hubName} />{/snippet}
				</Field>
			</Card.Section>
			<Card.Footer>
				<Button size="sm" type="reset">Cancel</Button>
				<Button size="sm" type="submit" variant="primary">Save</Button>
			</Card.Footer>
		</Card.Root>
	</form>
{/snippet}

{#snippet danger()}
	<div class="fill">
		<Card.Root>
			<Card.Header>
				<Card.Title level={3}>Unpair runner-eu-west</Card.Title>
				<Card.Description>
					Its sessions stop and leave this hub. Files on the machine stay where they are.
				</Card.Description>
				{#snippet actions()}
					<Button size="sm" variant="danger" aria-label="Unpair runner-eu-west">Unpair</Button>
				{/snippet}
			</Card.Header>
		</Card.Root>
	</div>
{/snippet}

{#snippet states()}
	<div class="fill">
		<Card.Root>
			<Card.Section padding="none">
				<Card.Row title="Send usage data" disabled>
					{#snippet control({ props })}
						<Switch {...props} bind:checked={telemetry} disabled />
					{/snippet}
				</Card.Row>
				<Card.Row
					title="Keep finished sessions on the daemon that ran them instead of moving them to the hub's archive"
					description="Their transcripts, tool output and diffs stay on that machine's disk and are read from there when you open them, so they are unavailable while it is offline."
				>
					{#snippet control({ props })}<Switch {...props} bind:checked={keep} />{/snippet}
				</Card.Row>
				<Card.Row
					title="Run sessions in a sandbox"
					description="Commands run in a container with the project mounted read-write and the rest of the disk read-only. Network access follows the kit's allow list, and a command that needs more stops and asks."
					tall
				>
					{#snippet control({ props })}<Switch {...props} bind:checked={sandbox} />{/snippet}
				</Card.Row>
				<Card.Row title="Approvals" description="When a session stops to ask you first.">
					{#snippet group({ props })}
						<RadioGroup.Root {...props} bind:value={approvals}>
							<RadioGroup.Item value="always">Every command</RadioGroup.Item>
							<RadioGroup.Item value="writes">Writes only</RadioGroup.Item>
							<RadioGroup.Item value="never">Never</RadioGroup.Item>
						</RadioGroup.Root>
					{/snippet}
				</Card.Row>
				<Card.Row
					title="Sign out of every device"
					description="Every browser and phone signed in as you."
				>
					{#snippet action({ props })}
						<Button {...props} size="sm" aria-label="Sign out of every device">Sign out</Button>
					{/snippet}
				</Card.Row>
				<Card.Row
					title="Kit"
					href="#kit"
					value="default, with 12 skills, 4 servers and the shared hooks of every project on this hub"
				/>
			</Card.Section>
		</Card.Root>
	</div>
{/snippet}

<ComponentPage name="Card" imports={['Card']}>
	<Example title="Settings page" align="start">
		<SettingsPage />
	</Example>

	<Example title="Form" align="start">
		{@render form()}
	</Example>

	<Example title="Rows that navigate" align="start">
		<div class="fill">
			<Card.Root>
				<Card.Section padding="list">
					<ListRowList label="Daemons">
						{#each daemons as daemon (daemon.id)}
							<ListRow
								href="#{daemon.id}"
								title={daemon.id}
								description={daemon.description}
								status={daemon.status}
								statusLabel={daemon.label}
								meta={daemon.meta}
							/>
						{/each}
					</ListRowList>
				</Card.Section>
			</Card.Root>
		</div>
	</Example>

	<Example title="Danger" align="start">
		{@render danger()}
	</Example>

	<Example title="States" align="start">
		{@render states()}
	</Example>

	<Example title="Narrow" align="start">
		<div class="narrow">
			{@render form()}
			{@render danger()}
			{@render states()}
		</div>
	</Example>

	<Example title="Right to left" align="start">
		<Config dir="rtl">
			<div class="rtl" dir="rtl">
				{@render form()}
				{@render states()}
				<div class="flat-column">
					<Card.Root variant="flat">
						<Card.Header>
							<Card.Title level={3}>Runs</Card.Title>
							<Card.Description>
								Time limit, retries and what happens to failed runs.
							</Card.Description>
						</Card.Header>
						<Card.Section padding="none"><SettingsRows group="runs" /></Card.Section>
					</Card.Root>
				</div>
			</div>
		</Config>
	</Example>

	<Example title="Flat beside surface" align="start">
		<div class="compare">
			<div class="variant">
				<p class="caption">Flat</p>
				<VariantPage variant="flat" />
			</div>
			<div class="variant">
				<p class="caption">Surface</p>
				<VariantPage variant="surface" />
			</div>
		</div>
	</Example>

	<Example title="Flat" align="start">
		<FlatCards />
	</Example>

	<Example title="Flat, narrow" align="start">
		<div class="narrow flat-narrow">
			<VariantPage variant="flat" />
			<FlatCards landmark={false} />
		</div>
	</Example>
</ComponentPage>

<style>
	.fill,
	.rtl {
		inline-size: 100%;
		max-inline-size: 40rem;
	}

	.narrow,
	.rtl {
		display: grid;
		gap: var(--palta-space-4);
	}

	.narrow {
		inline-size: 320px;
		max-inline-size: 100%;
	}

	/* Flat cards stand 32px apart. */
	.flat-narrow {
		gap: var(--palta-space-8);
	}

	/* A flat card's rows reach 8px past its text, into this padding. */
	.flat-column {
		padding-inline: var(--palta-space-4);
	}

	/* Side by side in the gallery's column, one under the other on a phone. */
	.compare {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
		align-items: start;
		gap: var(--palta-space-8);
		inline-size: 100%;
	}

	.variant {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-3);
		min-inline-size: 0;
	}

	.caption {
		margin: 0;
		padding-inline: var(--palta-space-4);
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
