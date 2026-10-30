<script lang="ts">
	import {
		Breadcrumb,
		Button,
		Config,
		DropdownMenu,
		PageHeader,
		Sidebar,
		StatusBadge,
		type BreadcrumbItem
	} from '#lib';
	import { iconClone, iconMore } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const trail: BreadcrumbItem[] = [
		{ id: 'admin', label: 'Admin', href: '#admin' },
		{ id: 'members', label: 'Members' }
	];
	const lineage: BreadcrumbItem[] = [
		{ id: 'planner', label: 'Planner', href: '#planner', status: 'success', statusLabel: 'Done' },
		{ id: 'fixer', label: 'Fixer', href: '#fixer', status: 'info', statusLabel: 'Running' },
		{ id: 'tests', label: 'Test writer', status: 'info', statusLabel: 'Running' }
	];
	const longTitle =
		'Move the nightly release pipelines off the shared build runners and onto the dedicated pool in eu-west before the freeze';
	const servers = ['build-01', 'build-02', 'runner-eu-west'];
	const rows = Array.from({ length: 60 }, (_, index) => `Step ${index + 1} finished`);
</script>

{#snippet members()}
	<PageHeader title="Members" heading={3}>
		{#snippet context()}<Breadcrumb items={trail} />{/snippet}
		{#snippet actions()}
			<Button size="sm">Export</Button>
			<Button size="sm" variant="primary">Invite members</Button>
		{/snippet}
	</PageHeader>
{/snippet}

{#snippet session(title: string, sticky = false, divider = false)}
	<PageHeader {title} heading={3} {sticky} {divider}>
		{#snippet start()}<Sidebar.Trigger />{/snippet}
		{#snippet status()}<StatusBadge status="info">Running</StatusBadge>{/snippet}
		{#snippet description()}<Breadcrumb label="Lineage" items={lineage} />{/snippet}
		{#snippet actions()}
			<Button size="sm" icon={iconClone}>Fork</Button>
			<Button size="sm" variant="danger">Stop</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							icon={iconMore}
							aria-label="More actions"
						/>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Item>Rename</DropdownMenu.Item>
					<DropdownMenu.Item variant="danger">Delete</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/snippet}
	</PageHeader>
{/snippet}

<ComponentPage name="PageHeader" doc="page-header">
	<Example title="Title and actions">
		<div class="frame">
			<PageHeader
				title="Servers"
				heading={3}
				description="Machines that run sessions for this workspace."
				divider
			>
				{#snippet actions()}<Button size="sm" variant="primary">Pair a server</Button>{/snippet}
			</PageHeader>
			<ul class="list">
				{#each servers as server (server)}<li class="row">{server}</li>{/each}
			</ul>
		</div>
	</Example>

	<Example title="With a trail">
		<div class="frame">{@render members()}</div>
	</Example>

	<Example title="Session">
		<div class="frame">{@render session('Fix the tooltip gap')}</div>
	</Example>

	<Example title="Long title" align="start">
		<div class="column">
			{#each [720, 500, 320] as width (width)}
				<div class="sized">
					<p class="caption">{width}px</p>
					<div class="frame" style:inline-size={`${width}px`}>{@render session(longTitle)}</div>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Sticky" align="start">
		<div class="scrollers">
			{#each [false, true] as divider (divider)}
				<!-- A tab stop, so the keyboard can scroll it. -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div
					class="frame scroller"
					role="region"
					aria-label={divider ? 'Session log with a divider' : 'Session log'}
					tabindex="0"
				>
					{@render session('Fix the tooltip gap', true, divider)}
					{#each rows as row (row)}<p class="row">{row}</p>{/each}
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Phone">
		<div class="frame phone">
			{@render members()}
			{@render session('Fix the tooltip gap')}
		</div>
	</Example>

	<Example title="Right to left">
		<Config dir="rtl">
			<div class="frame" dir="rtl">
				{@render members()}
				{@render session('Fix the tooltip gap')}
			</div>
		</Config>
	</Example>
</ComponentPage>

<style>
	.frame {
		inline-size: 100%;
		max-inline-size: 100%;
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.sized {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
	}

	.caption {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}

	.scrollers {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.scroller {
		flex: 1 1 18rem;
		block-size: 400px;
		overflow: auto;
	}

	.list {
		margin: 0;
		padding-block: var(--palta-space-2);
		padding-inline: 0;
		list-style: none;
	}

	.row {
		margin: 0;
		padding-block: var(--palta-space-2);
		padding-inline: var(--palta-space-5);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.phone {
		inline-size: 320px;
	}
</style>
