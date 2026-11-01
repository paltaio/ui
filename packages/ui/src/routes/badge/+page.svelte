<script lang="ts">
	import { resolve } from '$app/paths';
	import { Badge, StatusBadge, Table, type TableVariant } from '#lib';
	import { iconExternal, iconGit } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import { machines } from '../table/hosts.js';

	const variants: TableVariant[] = ['card', 'plain'];
	const shown = ['build-01', 'gpu-01', 'runner-05', 'edge-03', 'build-04'];
	const hosts = machines.filter((host) => shown.includes(host.name));

	const jobs = [
		{ name: 'Nightly build', status: 'progress', label: 'Running' },
		{
			name: 'Review the release notes before they go out to every mirror',
			status: 'warning',
			label: 'Waiting'
		},
		{ name: 'Backup', status: 'neutral', label: 'Idle' },
		{ name: 'Dependency update', status: 'danger', label: 'Failed' },
		{ name: 'Image cleanup', status: 'success', label: 'Done' }
	] as const;
</script>

<ComponentPage name="Badge" imports={['Badge', 'StatusBadge']}>
	<Example title="In each table variant" align="start">
		<div class="variants">
			{#each variants as variant (variant)}
				<Table.Root aria-label={`Hosts, ${variant}`} {variant}>
					<Table.Header>
						<Table.Row>
							<Table.Head>Host</Table.Head>
							<Table.Head>Status</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each hosts as host (host.name)}
							<Table.Row>
								<Table.Cell>{host.name}</Table.Cell>
								<Table.Cell>
									<StatusBadge status={host.status}>{host.label}</StatusBadge>
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			{/each}
		</div>
	</Example>

	<Example title="Tones">
		<Badge>Neutral</Badge>
		<Badge tone="success">Success</Badge>
		<Badge tone="progress">Progress</Badge>
		<Badge tone="info">Info</Badge>
		<Badge tone="warning">Warning</Badge>
		<Badge tone="danger">Danger</Badge>
		<Badge tone="disabled">Disabled</Badge>
	</Example>

	<Example title="Outline">
		<Badge variant="outline">Neutral</Badge>
		<Badge variant="outline" tone="success">Success</Badge>
		<Badge variant="outline" tone="info">Info</Badge>
		<Badge variant="outline" tone="warning">Warning</Badge>
		<Badge variant="outline" tone="danger">Danger</Badge>
		<Badge variant="outline" icon={iconGit}>main</Badge>
		<StatusBadge variant="outline" status="success">Done</StatusBadge>
	</Example>

	<Example title="Ghost">
		<Badge variant="ghost">Neutral</Badge>
		<Badge variant="ghost" tone="success">Success</Badge>
		<Badge variant="ghost" tone="info">Info</Badge>
		<Badge variant="ghost" tone="warning">Warning</Badge>
		<Badge variant="ghost" tone="danger">Danger</Badge>
		<Badge variant="ghost">12</Badge>
		<StatusBadge variant="ghost" status="danger">Failed</StatusBadge>
		<StatusBadge variant="ghost" status="neutral">Idle</StatusBadge>
	</Example>

	<Example title="Counts and icons">
		<Badge>3</Badge>
		<Badge>12</Badge>
		<Badge>128</Badge>
		<Badge tone="danger">2</Badge>
		<Badge icon={iconGit}>main</Badge>
	</Example>

	<Example title="Link">
		<Badge href={resolve('/tokens')} iconEnd={iconExternal}>Open link</Badge>
		<Badge href={resolve('/tokens')} variant="outline" iconEnd={iconExternal}>Open link</Badge>
		<Badge href={resolve('/tokens')} variant="ghost" iconEnd={iconExternal}>Open link</Badge>
		<Badge href={resolve('/tokens')} tone="info">Docs</Badge>
	</Example>

	<Example title="Status">
		<StatusBadge status="progress">Running</StatusBadge>
		<StatusBadge status="info">Update available</StatusBadge>
		<StatusBadge status="warning">Waiting</StatusBadge>
		<StatusBadge status="neutral">Idle</StatusBadge>
		<StatusBadge status="danger">Failed</StatusBadge>
		<StatusBadge status="success">Done</StatusBadge>
		<StatusBadge status="disabled">Disabled</StatusBadge>
	</Example>

	<Example title="In a list">
		<ul class="list">
			{#each jobs as { name, status, label } (name)}
				<li>
					<span class="name">{name}</span>
					<StatusBadge {status}>{label}</StatusBadge>
				</li>
			{/each}
		</ul>
	</Example>
</ComponentPage>

<style>
	.variants {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: var(--palta-space-5);
		inline-size: 100%;
	}

	.list {
		display: grid;
		inline-size: min(100%, 18rem);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.list li {
		display: flex;
		min-inline-size: 0;
		align-items: center;
		gap: var(--palta-space-3);
		min-block-size: var(--palta-row-h);
	}

	.name {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
