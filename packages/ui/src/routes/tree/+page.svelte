<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { Button, DropdownMenu, Icon, ScrollArea, StatusBadge, Tree } from '#lib';
	import {
		iconClose,
		iconConsole,
		iconDelete,
		iconMembers,
		iconMore,
		iconRefresh
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import {
		fileIcon,
		list,
		release,
		runStatuses,
		sectionPath,
		settings,
		teams,
		top,
		type FileEntry,
		type Run,
		type Section,
		type Team
	} from './data.js';

	// File browser: a folder lists its entries the first time it opens.
	let folders: Record<string, FileEntry[]> = $state.raw({});
	let file: string | undefined = $state();
	const startOpen = ['src'];
	let open: string[] = $state(startOpen);
	const requested = new SvelteSet<string>();
	const failed = new SvelteSet<string>();
	// The first listing of this folder fails, as a request to a server that is down would.
	let unreachable = 'backups';

	function load(paths: string[]) {
		for (const path of paths) {
			if (requested.has(path)) continue;
			requested.add(path);
			const fail = path === unreachable;
			if (fail) unreachable = '';
			list(path, fail).then(
				(entries) => (folders = { ...folders, [path]: entries }),
				() => failed.add(path)
			);
		}
	}
	load(startOpen);

	function retry(path: string) {
		failed.delete(path);
		requested.delete(path);
		load([path]);
	}

	// Runs: the row menus report here.
	let message = $state('');
	let runs = $state.raw(release);
	let runsOpen = $state(['release', 'test', 'test/integration']);
	let run: string | undefined = $state('test/integration');

	function remove(list: Run[], id: string): Run[] {
		return list
			.filter((item) => item.id !== id)
			.map((item) => ({ ...item, runs: remove(item.runs, id) }));
	}

	let section: string | undefined = $state('appearance/theme');
	let sectionsOpen = $state(['appearance']);
	const path = $derived(section ? sectionPath(section) : []);
	const current = $derived(path.at(-1));
</script>

{#snippet emptyFolder()}
	Empty folder
{/snippet}

{#snippet entry(item: FileEntry)}
	{const entries = $derived(folders[item.path])}
	{#snippet listError()}
		Could not list {item.name}.
		<Button size="sm" variant="ghost" icon={iconRefresh} onclick={() => retry(item.path)}>
			Retry
		</Button>
	{/snippet}
	<Tree.Item
		value={item.path}
		label={item.name}
		hasChildren={item.folder && (entries === undefined || entries.length > 0)}
		empty={item.folder ? emptyFolder : undefined}
		error={failed.has(item.path) ? listError : undefined}
	>
		{#snippet row()}
			<Icon icon={fileIcon(item)} />
			<span class="palta-tree-label" title={item.name}>{item.name}</span>
		{/snippet}
		{#snippet items()}
			{#each entries ?? [] as child (child.path)}
				{@render entry(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

{#snippet runRow(item: Run)}
	<Tree.Item value={item.id} label={item.name}>
		{#snippet row()}
			<span class="palta-tree-label">{item.name}</span>
			<StatusBadge variant="ghost" status={runStatuses[item.status][0]}>
				{runStatuses[item.status][1]}
			</StatusBadge>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							icon={iconMore}
							aria-label={`Actions for ${item.name}`}
						/>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end">
					<DropdownMenu.Item
						icon={iconConsole}
						onSelect={() => (message = `Opened the log of ${item.name}.`)}
					>
						Open log
					</DropdownMenu.Item>
					<DropdownMenu.Item
						icon={iconRefresh}
						disabled={item.status === 'running' || item.status === 'waiting'}
						onSelect={() => (message = `Started ${item.name} again.`)}
					>
						Run again
					</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item
						icon={iconClose}
						variant="danger"
						disabled={item.status === 'done' || item.status === 'failed'}
						onSelect={() => (message = `Canceled ${item.name}.`)}
					>
						Cancel
					</DropdownMenu.Item>
					<DropdownMenu.Item
						icon={iconDelete}
						variant="danger"
						onSelect={() => {
							runs = remove(runs, item.id);
							message = `Deleted ${item.name}.`;
						}}
					>
						Delete
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/snippet}
		{#snippet items()}
			{#each item.runs as child (child.id)}
				{@render runRow(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

{#snippet team(item: Team)}
	<Tree.Item value={item.id} label={item.name}>
		{#snippet row()}
			<Icon icon={iconMembers} />
			<span class="palta-tree-label">{item.name}</span>
			<span class="count">{item.members.length + item.teams.length}</span>
		{/snippet}
		{#snippet items()}
			{#each item.teams as child (child.id)}
				{@render team(child)}
			{/each}
			{#each item.members as member (member.id)}
				<Tree.Item value={member.id} disabled={member.away}>
					{member.name}{member.away ? ' (away)' : ''}
				</Tree.Item>
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

{#snippet settingsSection(item: Section)}
	<Tree.Item value={item.id} label={item.name}>
		{#snippet row()}
			{#if item.icon}<Icon icon={item.icon} />{/if}
			<span class="palta-tree-label">{item.name}</span>
		{/snippet}
		{#snippet items()}
			{#each item.sections as child (child.id)}
				{@render settingsSection(child)}
			{/each}
		{/snippet}
	</Tree.Item>
{/snippet}

<ComponentPage name="Tree" imports={['Tree']}>
	<Example title="File browser with folders that load on open" align="start">
		<div class="column">
			<div class="panel">
				<ScrollArea class="files" focusable={false}>
					<Tree.Root
						label="Files"
						bind:selected={file}
						bind:expanded={open}
						onExpandedChange={load}
					>
						{#each top as item (item.path)}
							{@render entry(item)}
						{/each}
					</Tree.Root>
				</ScrollArea>
			</div>
			<p class="status">{file ? `Selected ${file}` : 'No file selected'}</p>
		</div>
	</Example>

	<Example title="Runs with status and a row menu" align="start">
		<div class="column">
			<div class="panel">
				<Tree.Root label="Runs of release 2.4.0" bind:selected={run} bind:expanded={runsOpen}>
					{#each runs as item (item.id)}
						{@render runRow(item)}
					{/each}
				</Tree.Root>
			</div>
			<p class="status" role="status">{message}</p>
		</div>
	</Example>

	<Example title="Compact, with guides" align="start">
		<div class="panel narrow">
			<Tree.Root
				label="Teams"
				density="compact"
				guides
				expanded={['platform', 'platform/infra', 'platform/tooling', 'design']}
			>
				{#each teams as item (item.id)}
					{@render team(item)}
				{/each}
			</Tree.Root>
		</div>
	</Example>

	<Example title="Settings sections">
		<div class="settings">
			<div class="panel">
				<Tree.Root label="Settings" bind:selected={section} bind:expanded={sectionsOpen}>
					{#each settings as item (item.id)}
						{@render settingsSection(item)}
					{/each}
				</Tree.Root>
			</div>
			<section class="detail" aria-labelledby="settings-heading">
				<p class="trail">{path.map((part) => part.name).join(' / ')}</p>
				<h3 id="settings-heading">{current?.name}</h3>
				<p>{current?.description}</p>
			</section>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.panel {
		inline-size: min(100%, 24rem);
		padding: var(--palta-space-1);
		border-radius: var(--palta-radius-lg);
		background-color: var(--palta-color-surface-canvas);
	}

	.panel :global(.files) {
		block-size: 20rem;
	}

	.narrow {
		inline-size: min(100%, 18rem);
	}

	.count {
		color: var(--palta-color-content-tertiary);
		font-variant-numeric: tabular-nums;
	}

	.status {
		margin: 0;
		min-block-size: var(--palta-leading-body);
		color: var(--palta-color-content-secondary);
	}

	.settings {
		display: grid;
		grid-template-columns: 16rem minmax(0, 1fr);
		align-items: start;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.settings .panel {
		inline-size: auto;
	}

	@media (width < 48rem) {
		.settings {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	.detail {
		display: grid;
		gap: var(--palta-space-2);
	}

	.detail p {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}

	.detail .trail {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
	}

	h3 {
		margin: 0;
		font-size: var(--palta-text-heading);
		line-height: var(--palta-leading-heading);
		font-weight: var(--palta-weight-medium);
	}
</style>
