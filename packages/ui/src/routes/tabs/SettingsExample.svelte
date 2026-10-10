<!--
@component
Settings sections in a vertical tab list beside their panels.
-->
<script lang="ts">
	import { Tabs } from '#lib';

	let section = $state('general');

	const sections = [
		{
			value: 'general',
			label: 'General',
			rows: [
				['Name', 'storefront'],
				['Region', 'eu-west'],
				['Owner', 'platform']
			]
		},
		{
			value: 'deployments',
			label: 'Deployments',
			rows: [
				['Branch', 'main'],
				['Strategy', 'Rolling, one host at a time'],
				['Health check', '/healthz every 10 s']
			]
		},
		{
			value: 'snapshots',
			label: 'Snapshots',
			rows: [
				['Schedule', 'Daily at 02:00'],
				['Kept', '30 daily, 12 weekly'],
				['Last run', 'Today, 02:00, 4.2 GB']
			]
		},
		{
			value: 'logs',
			label: 'Logs',
			rows: [
				['Retention', '14 days'],
				['Level', 'info'],
				['Forward to', 'logs.internal:5140']
			]
		},
		{
			value: 'access',
			label: 'Access',
			rows: [
				['Members', '6'],
				['Deploy keys', '2'],
				['Two-factor', 'Required']
			]
		}
	];
</script>

<div class="example">
	<Tabs.Root bind:value={section} orientation="vertical" class="settings">
		<Tabs.List aria-label="Settings">
			{#each sections as { value, label } (value)}
				<Tabs.Trigger {value}>{label}</Tabs.Trigger>
			{/each}
		</Tabs.List>
		{#each sections as { value, label, rows } (value)}
			<Tabs.Content {value}>
				<h3>{label}</h3>
				<dl>
					{#each rows as [term, detail] (term)}
						<dt>{term}</dt>
						<dd>{detail}</dd>
					{/each}
				</dl>
			</Tabs.Content>
		{/each}
	</Tabs.Root>
</div>

<style>
	.example {
		display: contents;
	}

	.example :global(.settings) {
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	h3 {
		margin: 0 0 var(--palta-space-3);
		font-size: var(--palta-text-heading);
		line-height: var(--palta-leading-heading);
		font-weight: var(--palta-weight-strong);
		letter-spacing: var(--palta-tracking-heading);
	}

	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: var(--palta-space-2) var(--palta-space-6);
		margin: 0;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	dt {
		color: var(--palta-color-content-secondary);
	}

	dd {
		margin: 0;
	}
</style>
