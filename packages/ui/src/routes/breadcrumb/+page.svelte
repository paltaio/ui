<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Breadcrumb, Config, type BreadcrumbItem, type BreadcrumbVariant } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const to = (id: string) => `${resolve('/breadcrumb')}?at=${id}`;

	const session: BreadcrumbItem[] = [
		{ id: 'project', label: 'palta-ui', href: to('project') },
		{ id: 'session', label: 'Fix the tooltip gap' }
	];

	const lineage: BreadcrumbItem[] = [
		{
			id: 'planner',
			label: 'Planner',
			href: to('planner'),
			status: 'progress',
			statusLabel: 'Running'
		},
		{
			id: 'researcher',
			label: 'Researcher',
			href: to('researcher'),
			status: 'warning',
			statusLabel: 'Waiting for you'
		},
		{ id: 'writer', label: 'Test writer', status: 'danger', statusLabel: 'Failed' }
	];

	const trail: BreadcrumbItem[] = [
		{ id: 'workspace', label: 'Workspace', href: to('workspace') },
		{ id: 'projects', label: 'Projects', href: to('projects') },
		{ id: 'palta-ui', label: 'palta-ui', href: to('palta-ui') },
		{ id: 'sessions', label: 'Sessions', href: to('sessions') },
		{ id: 'run', label: 'Run 41', href: to('run'), status: 'progress', statusLabel: 'Running' },
		{
			id: 'review',
			label: 'Review',
			href: to('review'),
			status: 'warning',
			statusLabel: 'Waiting for you'
		},
		{ id: 'fix', label: 'Fix the tooltip gap', href: to('fix') }
	];

	const long: BreadcrumbItem[] = [
		{ id: 'org', label: 'Infrastructure and platform engineering', href: to('org') },
		{ id: 'repo', label: 'palta-ui-design-system-monorepo', href: to('repo') },
		{ id: 'branch', label: 'feature/breadcrumb-collapse-and-narrow-mode', href: to('branch') },
		{
			id: 'task',
			label: 'Keep the session header on one line when the lineage is six levels deep'
		}
	];

	let chosen: string | null = $state(null);

	const sections: BreadcrumbItem[] = [
		'Overview',
		'Settings',
		'Members',
		'Billing',
		'Invoices',
		'March 2026'
	].map((label) => ({ id: label, label, onSelect: () => (chosen = label) }));

	const labels = new Map(
		[...session, ...lineage, ...trail, ...long].map((item) => [item.id, item.label])
	);
	const reached = $derived(labels.get(page.url.searchParams.get('at') ?? ''));
</script>

{#snippet column(width: string, variant: BreadcrumbVariant = 'plain')}
	<div class="column" style:--column={width}>
		<Breadcrumb label="Lineage" items={lineage} {variant} />
		<Breadcrumb items={trail} {variant} />
	</div>
{/snippet}

<ComponentPage name="Breadcrumb">
	<p class="reached">{reached ? `Followed: ${reached}` : 'Follow a link to see it here.'}</p>

	<Example title="Project and session">
		<div class="column">
			<Breadcrumb items={session} />
		</div>
	</Example>

	<Example title="Lineage with state">
		<div class="column">
			<Breadcrumb label="Lineage" items={lineage} />
		</div>
	</Example>

	<Example title="Long trail">
		<div class="column">
			<Breadcrumb items={trail} />
		</div>
	</Example>

	<Example title="Long labels">
		<div class="column">
			<Breadcrumb items={long} />
		</div>
	</Example>

	<Example title="Narrow" align="start">
		<div class="columns">
			{@render column('320px')}
			{@render column('720px')}
		</div>
	</Example>

	<Example title="Buttons">
		<div class="column">
			<Breadcrumb label="Account" items={sections} />
			<output>{chosen ? `Chose ${chosen}` : 'Nothing chosen'}</output>
		</div>
	</Example>

	<Example title="Right to left" align="start">
		<Config dir="rtl">
			<div class="column" dir="rtl">
				<Breadcrumb label="Lineage" items={lineage} />
				<Breadcrumb items={trail} />
				<Breadcrumb label="Lineage" items={lineage} variant="well" />
			</div>
		</Config>
	</Example>

	<Example title="Well">
		<div class="column">
			<Breadcrumb items={session} variant="well" />
			<Breadcrumb label="Lineage" items={lineage} variant="well" />
			<Breadcrumb items={trail} variant="well" />
		</div>
	</Example>

	<Example title="Well, narrow" align="start">
		{@render column('320px', 'well')}
	</Example>

	<Example title="Ending at the parent">
		<div class="column">
			<Breadcrumb items={trail} end="parent" />
			<div class="path">
				<Breadcrumb items={session} end="parent" />
				<strong>{session[session.length - 1].label}</strong>
			</div>
		</div>
	</Example>
</ComponentPage>

<style>
	.reached {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.columns {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: min(100%, var(--column, 40rem));
	}

	/* The trail is as wide as its crumbs, and the slash after the parent leads into the name. */
	.path {
		--palta-breadcrumb-container: normal;
		--palta-breadcrumb-end-separator: flex;

		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
	}

	.path strong {
		margin-inline-start: var(--palta-space-1);
		overflow: hidden;
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-weight: var(--palta-weight-strong);
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	/* Lines up with the text of the first crumb. */
	output {
		padding-inline: var(--palta-space-1);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
