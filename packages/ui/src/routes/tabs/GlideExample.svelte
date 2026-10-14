<!--
@component
A glide row and a glide column, with checkboxes that turn on slow motion and manual activation for both.
-->
<script lang="ts">
	import { Tabs } from '#lib';
	import { milliseconds } from '#lib/motion/time.js';

	let stage = $state('overview');
	let column = $state('general');
	/** The slide duration in milliseconds while slow motion is on: five times the default. */
	let slowDuration: number | undefined = $state();
	let activation: 'automatic' | 'manual' = $state('automatic');

	function toggleSlow(event: Event & { currentTarget: HTMLInputElement }) {
		const base = getComputedStyle(event.currentTarget).getPropertyValue(
			'--palta-duration-moderate'
		);
		slowDuration = event.currentTarget.checked ? milliseconds(base) * 5 : undefined;
	}

	const stages = [
		{ value: 'overview', label: 'Overview' },
		{ value: 'deployments', label: 'Deployments' },
		{ value: 'logs', label: 'Logs' },
		{ value: 'snapshots', label: 'Snapshots' },
		{ value: 'tokens', label: 'Access tokens' },
		{ value: 'hooks', label: 'Webhooks' },
		{ value: 'usage', label: 'Usage' }
	];

	const columns = [
		'General',
		'Deployments',
		'Domains',
		'Environment',
		'Snapshots',
		'Logs',
		'Alerts',
		'Access',
		'Billing'
	].map((label) => ({ value: label.toLowerCase(), label }));
</script>

<div class="glide">
	<Tabs.Root bind:value={stage} {activation}>
		<Tabs.List variant="glide" size="sm" duration={slowDuration} aria-label="Deployment">
			{#each stages as { value, label } (value)}
				<Tabs.Trigger {value}>{label}</Tabs.Trigger>
			{/each}
		</Tabs.List>
		{#each stages as { value, label } (value)}
			<Tabs.Content {value}>
				<p class="summary">{label} for storefront</p>
			</Tabs.Content>
		{/each}
	</Tabs.Root>
	<Tabs.Root bind:value={column} orientation="vertical" {activation} class="glide-column">
		<Tabs.List variant="glide" size="sm" duration={slowDuration} aria-label="Project settings">
			{#each columns as { value, label } (value)}
				<Tabs.Trigger {value}>{label}</Tabs.Trigger>
			{/each}
		</Tabs.List>
		{#each columns as { value, label } (value)}
			<Tabs.Content {value}>
				<p class="summary">{label} for storefront</p>
			</Tabs.Content>
		{/each}
	</Tabs.Root>
	<label class="option">
		<input type="checkbox" onchange={toggleSlow} />
		Slow motion
	</label>
	<label class="option">
		<input
			type="checkbox"
			onchange={(event) => (activation = event.currentTarget.checked ? 'manual' : 'automatic')}
		/>
		Manual activation
	</label>
</div>

<style>
	.glide {
		display: grid;
		gap: var(--palta-space-2);
		inline-size: min(100%, calc(var(--palta-space-12) * 6));
	}

	.glide :global(.glide-column) {
		gap: var(--palta-space-3);
		block-size: calc(var(--palta-space-12) * 3.5);
	}

	.option {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.summary {
		padding: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-variant-numeric: tabular-nums;
	}
</style>
