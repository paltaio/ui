<script lang="ts">
	import { resolve } from '$app/paths';
	import {
		Badge,
		Button,
		Card,
		HoverCard,
		StatusBadge,
		Table,
		type StatusBadgeState,
		type TableVariant
	} from '#lib';
	import { iconExternal, iconGit } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import { jobHosts } from '../table/hosts.js';
	import { flags, pipelines, queue, reasons } from './data.js';
	import ReasonsPanel from './ReasonsPanel.svelte';

	const variants: TableVariant[] = ['card', 'plain'];
	const shown = ['build-01', 'gpu-01', 'runner-05', 'edge-03', 'build-04'];
	const hosts = jobHosts.filter((host) => shown.includes(host.name));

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

	const stateVariants = ['soft', 'outline', 'ghost'] as const;
	const states: [StatusBadgeState, string][] = [
		['done', 'Done'],
		['running', 'Running'],
		['waiting', 'Queued'],
		['attention', 'Paused'],
		['failed', 'Failed'],
		['stopped', 'Cancelled']
	];

	const actions = { retry, log: viewLog };
</script>

{#snippet stateRows()}
	<div class="states">
		{#each stateVariants as variant (variant)}
			{#each states as [state, label] (state)}
				<StatusBadge {variant} {state}>{label}</StatusBadge>
			{/each}
		{/each}
	</div>
{/snippet}

{#snippet retry()}
	<Button variant="ghost" size="sm">Retry</Button>
{/snippet}

{#snippet viewLog()}
	<Button variant="ghost" size="sm" href="#log-export">View log</Button>
{/snippet}

{#snippet pipelineName(pipeline: (typeof pipelines)[number])}
	<span class="pipeline">
		{pipeline.name}
		{#each pipeline.flags as key (key)}
			{const flag = flags[key]}
			<HoverCard.Root>
				<HoverCard.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="sm" icon={flag.icon} aria-label={flag.name} />
					{/snippet}
				</HoverCard.Trigger>
				<HoverCard.Content aria-label={flag.name} width="wide">
					<p>{flag.text}</p>
				</HoverCard.Content>
			</HoverCard.Root>
		{/each}
	</span>
{/snippet}

{#snippet pipelineTags(pipeline: (typeof pipelines)[number])}
	<span class="tags">
		{#each pipeline.tags as tag (tag)}
			<Badge>{tag}</Badge>
		{/each}
	</span>
{/snippet}

<ComponentPage
	name="Badge"
	imports={['Badge', 'Button', 'Card', 'HoverCard', 'Resizable', 'StatusBadge']}
>
	<Example title="In each table variant">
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

	<Example title="States">
		<div class="surfaces sized">
			{@render stateRows()}
			<Card.Root>
				<Card.Section>
					{@render stateRows()}
				</Card.Section>
			</Card.Root>
		</div>
	</Example>

	<Example title="Reasons in a table">
		<div class="wide reasons">
			<Table.Root aria-label="Jobs" variant="plain">
				<Table.Header>
					<Table.Row>
						<Table.Head>Job</Table.Head>
						<Table.Head>State</Table.Head>
						<Table.Head>Started</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each queue as job (job.name)}
						<Table.Row>
							<Table.Cell>{job.name}</Table.Cell>
							<Table.Cell>
								<div class="state">
									<StatusBadge
										variant="ghost"
										state={job.state}
										reason={job.reason}
										action={job.action && actions[job.action]}>{job.label}</StatusBadge
									>
								</div>
							</Table.Cell>
							<Table.Cell>{job.started}</Table.Cell>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	</Example>

	<Example title="Reasons on a card">
		<div class="wide">
			<Card.Root>
				<Card.Section>
					<ul class="list card-list">
						<li>
							<span class="name">Dependency update</span>
							<StatusBadge state="failed" reason={reasons.failed} action={retry}>Failed</StatusBadge
							>
						</li>
						<li>
							<span class="name">Mirror sync</span>
							<StatusBadge state="attention" reason={reasons.maintenance}>Paused</StatusBadge>
						</li>
						<li>
							<span class="name">Release notes review</span>
							<StatusBadge state="waiting" reason={reasons.queued}>Queued</StatusBadge>
						</li>
						<li>
							<span class="name">Image cleanup</span>
							<StatusBadge state="done">Done</StatusBadge>
						</li>
					</ul>
				</Card.Section>
			</Card.Root>
		</div>
	</Example>

	<Example title="Reasons in a resizable panel">
		<ReasonsPanel />
	</Example>

	<Example title="Tags, flags and states">
		<div class="wide surfaces stretch">
			<Card.Root>
				<Card.Section>
					<div class="pipelines-table">
						<Table.Root aria-label="Pipelines">
							<Table.Header>
								<Table.Row>
									<Table.Head>Pipeline</Table.Head>
									<Table.Head>Tags</Table.Head>
									<Table.Head>State</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{#each pipelines as pipeline (pipeline.name)}
									<Table.Row>
										<Table.Cell>{@render pipelineName(pipeline)}</Table.Cell>
										<Table.Cell>{@render pipelineTags(pipeline)}</Table.Cell>
										<Table.Cell>
											<StatusBadge state={pipeline.state}>{pipeline.label}</StatusBadge>
										</Table.Cell>
									</Table.Row>
								{/each}
							</Table.Body>
						</Table.Root>
					</div>
					<ul class="pipelines-list" aria-label="Pipelines">
						{#each pipelines as pipeline (pipeline.name)}
							<li>
								{@render pipelineName(pipeline)}
								<div class="line">
									{@render pipelineTags(pipeline)}
									<StatusBadge state={pipeline.state}>{pipeline.label}</StatusBadge>
								</div>
							</li>
						{/each}
					</ul>
				</Card.Section>
			</Card.Root>
			<Card.Root>
				<Card.Section>
					<div class="line">
						{@render pipelineName(pipelines[0])}
						{@render pipelineTags(pipelines[0])}
						<StatusBadge state={pipelines[0].state}>{pipelines[0].label}</StatusBadge>
					</div>
				</Card.Section>
			</Card.Root>
		</div>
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
	/*
	 * The stage has no padding, so the plain table's text starts 12px in and its rows stay inside
	 * it; the 24px gap keeps them 12px clear of the card table's ring.
	 */
	.variants {
		--palta-table-inset: var(--palta-space-3);

		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.wide {
		inline-size: 100%;
	}

	/* The stage has no padding, so the plain table's text starts 12px in and its rows stay inside. */
	.reasons {
		--palta-table-inset: var(--palta-space-3);
	}

	/* Each card takes its content's width, so its start and end space match. */
	.surfaces {
		display: grid;
		justify-items: start;
		gap: var(--palta-space-4);
	}

	/* The State column has room for the reason column, the gap and the widest action. */
	.state {
		min-inline-size: max-content;
	}

	.surfaces.stretch {
		justify-items: stretch;
	}

	/*
	 * A Card holds its inline size, so it cannot take its content's width: the column takes the
	 * rows' width plus the card's two insets, and the card fills it.
	 */
	.sized {
		grid-template-columns: max-content;
		justify-items: stretch;
	}

	.sized > .states {
		margin-inline-end: calc(2 * var(--palta-space-4));
	}

	.states {
		display: grid;
		grid-template-columns: repeat(6, max-content);
		align-items: center;
		gap: var(--palta-space-3);
	}

	.tags,
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3);
	}

	.tags {
		flex-wrap: nowrap;
		gap: var(--palta-space-1);
	}

	/* The flags' rings fit the 4px between and around them. */
	.pipeline {
		display: inline-flex;
		align-items: center;
		gap: calc(var(--palta-focus-width) + var(--palta-focus-offset));
		padding-block: calc(var(--palta-focus-width) + var(--palta-focus-offset));
	}

	/* On a coarse pointer the flags sit 8px apart, so no flag's tap area covers the next. */
	@media (pointer: coarse) {
		.pipeline {
			gap: var(--palta-space-2);
		}
	}

	/* The cells' text lines up with the card's; the cells carry 12px of padding. */
	.pipelines-table :global(.palta-table-container) {
		margin-inline: calc(-1 * var(--palta-space-3));
	}

	/*
	 * In forced colors a table's lines run the full row, so the table keeps the card's inset and
	 * its outer cells drop their padding: the lines and the text both start 16px in.
	 */
	@media (forced-colors: active) {
		.pipelines-table :global(.palta-table-container) {
			margin-inline: 0;
		}

		.pipelines-table :global(.palta-table-row > :first-child) {
			padding-inline-start: 0;
		}

		.pipelines-table :global(.palta-table-row > :last-child) {
			padding-inline-end: 0;
		}
	}

	.pipelines-list {
		display: none;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.pipelines-list li {
		display: grid;
		gap: var(--palta-space-1);
		padding-block: var(--palta-space-2);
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

	.card-list {
		inline-size: 100%;
	}

	/* A 12rem name column, so the states line up; on a narrow card every state goes under its name. */
	.card-list li {
		display: grid;
		grid-template-columns: 12rem minmax(0, 1fr);
		align-items: center;
		justify-items: start;
		padding-block: var(--palta-space-2);
	}

	.name {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	@media (width < 40rem) {
		.states {
			grid-template-columns: repeat(3, max-content);
		}

		.pipelines-table {
			display: none;
		}

		.pipelines-list {
			display: grid;
		}

		.card-list li {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--palta-space-1);
		}
	}
</style>
