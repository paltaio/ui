<script lang="ts">
	import { tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { SvelteMap } from 'svelte/reactivity';
	import { AlertDialog, Badge, Button, Dialog, DropdownMenu, Field, Input, Sidebar } from '#lib';
	import {
		iconArchive,
		iconDelete,
		iconDown,
		iconMore,
		iconMove,
		iconPin,
		iconRename,
		iconServer,
		iconUnpin,
		iconView
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	interface Host {
		name: string;
		group: string;
		region: string;
		status: string;
		pinned: boolean;
		archived: boolean;
	}

	const groups = ['storefront', 'billing-api', 'edge-cache'];

	let hosts: Host[] = $state([
		{
			name: 'web-01',
			group: 'storefront',
			region: 'eu-west',
			status: 'Running',
			pinned: true,
			archived: false
		},
		{
			name: 'web-02',
			group: 'storefront',
			region: 'eu-west',
			status: 'Running',
			pinned: false,
			archived: false
		},
		{
			name: 'db-01',
			group: 'billing-api',
			region: 'us-east',
			status: 'Updating',
			pinned: false,
			archived: false
		},
		{
			name: 'cache-01',
			group: 'edge-cache',
			region: 'ap-south',
			status: 'Stopped',
			pinned: false,
			archived: true
		}
	]);

	let list: HTMLUListElement;
	/** Each row's menu button in the list. */
	const menuButtons = new SvelteMap<Host, HTMLElement>();
	/** The rename dialog, the host it renames, and the name typed so far. */
	const renaming: { open: boolean; host: Host | null; draft: string } = $state({
		open: false,
		host: null,
		draft: ''
	});
	/** The delete confirmation and the host it asks about. */
	const deleting: { open: boolean; host: Host | null } = $state({ open: false, host: null });
	let confirmed = false;

	function menuButton(host: Host): Attachment<HTMLElement> {
		return (node) => {
			menuButtons.set(host, node);
			return () => menuButtons.delete(host);
		};
	}

	function rename(host: Host) {
		renaming.host = host;
		renaming.draft = host.name;
		renaming.open = true;
	}

	function save(event: SubmitEvent) {
		event.preventDefault();
		const name = renaming.draft.trim();
		if (renaming.host && name) renaming.host.name = name;
		renaming.open = false;
	}

	function ask(host: Host) {
		deleting.host = host;
		confirmed = false;
		deleting.open = true;
	}

	/**
	 * Runs once the confirmation has closed and focus went back to the row's menu button. That row
	 * is then removed, and focus moves to the menu button of the next row, the previous one, or the
	 * list.
	 */
	function removeOnClose() {
		return async () => {
			const target = deleting.host;
			if (!confirmed || !target) return;
			const index = hosts.indexOf(target);
			hosts = hosts.filter((host) => host !== target);
			await tick();
			const next = hosts[index] ?? hosts[index - 1];
			(next ? menuButtons.get(next) : list)?.focus();
		};
	}

	const columns = { group: 'Group', region: 'Region', status: 'Status' } as const;
	type Column = keyof typeof columns;
	const shown: Record<Column, boolean> = $state({ group: true, region: false, status: true });
	const sorts = { name: 'Name', group: 'Group', status: 'Status' } as const;
	type Sort = keyof typeof sorts;
	let sort: Sort = $state('name');
	const sorted = $derived(hosts.toSorted((a, b) => a[sort].localeCompare(b[sort])));

	let settingsOpen = $state(false);
	let region = $state('eu-west');
	const regions = ['eu-west', 'us-east', 'ap-south'];

	let sidebarActive = $state('web-01');
</script>

{#snippet rowMenu(host: Host, label: string, attach?: Attachment<HTMLElement>)}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					{@attach attach}
					size="sm"
					variant="ghost"
					icon={iconMore}
					aria-label={label}
				/>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			<DropdownMenu.Item
				icon={host.pinned ? iconUnpin : iconPin}
				onSelect={() => (host.pinned = !host.pinned)}
			>
				{host.pinned ? 'Unpin' : 'Pin'}
			</DropdownMenu.Item>
			<DropdownMenu.Item icon={iconRename} onSelect={() => rename(host)}>
				Rename...
			</DropdownMenu.Item>
			<DropdownMenu.Item icon={iconArchive} onSelect={() => (host.archived = !host.archived)}>
				{host.archived ? 'Unarchive' : 'Archive'}
			</DropdownMenu.Item>
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger icon={iconMove}>Move to group</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent>
					<DropdownMenu.RadioGroup bind:value={host.group}>
						{#each groups as group (group)}
							<DropdownMenu.RadioItem value={group}>{group}</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
			<DropdownMenu.Separator />
			<DropdownMenu.Item
				icon={iconDelete}
				variant="danger"
				aria-haspopup="dialog"
				onSelect={() => ask(host)}
			>
				Delete...
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

<ComponentPage name="DropdownMenu" doc="dropdown-menu" imports={['Button', 'DropdownMenu']}>
	<Example title="Row actions">
		<ul class="list" bind:this={list} tabindex="-1" aria-label="Hosts">
			{#each hosts as host (host)}
				<li class={{ archived: host.archived }}>
					<span class="name">
						{host.name}
						{#if host.pinned}<span class="meta">Pinned</span>{/if}
						{#if host.archived}<Badge>Archived</Badge>{/if}
					</span>
					<span class="meta">{host.group}</span>
					{@render rowMenu(host, `Actions for ${host.name}`, menuButton(host))}
				</li>
			{:else}
				<li class="meta">No hosts left. Reload the page to get them back.</li>
			{/each}
		</ul>
		<Dialog.Root bind:open={renaming.open}>
			<Dialog.Content>
				<Dialog.Title>Rename {renaming.host?.name}</Dialog.Title>
				<form class="form" onsubmit={save}>
					<Field label="Name">
						{#snippet child({ props })}
							<Input {...props} name="name" bind:value={renaming.draft} autocomplete="off" />
						{/snippet}
					</Field>
					<div class="actions">
						<Dialog.Close>
							{#snippet child({ props })}
								<Button {...props}>Cancel</Button>
							{/snippet}
						</Dialog.Close>
						<Button type="submit" variant="primary">Rename</Button>
					</div>
				</form>
			</Dialog.Content>
		</Dialog.Root>
		<AlertDialog.Root bind:open={deleting.open}>
			<AlertDialog.Content {@attach removeOnClose}>
				<AlertDialog.Title>Delete {deleting.host?.name}?</AlertDialog.Title>
				<AlertDialog.Description>
					The host and its snapshots are removed. Its group keeps running.
				</AlertDialog.Description>
				<div class="actions">
					<AlertDialog.Cancel>
						{#snippet child({ props })}
							<Button {...props}>Keep host</Button>
						{/snippet}
					</AlertDialog.Cancel>
					<AlertDialog.Action>
						{#snippet child({ props })}
							<Button {...props} variant="danger" onclick={() => (confirmed = true)}>Delete</Button>
						{/snippet}
					</AlertDialog.Action>
				</div>
			</AlertDialog.Content>
		</AlertDialog.Root>
	</Example>

	<Example title="Columns and sort order">
		<div class="table-tools">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} size="sm" icon={iconView}>Columns</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.Group>
						<DropdownMenu.Label>Show columns</DropdownMenu.Label>
						{#each Object.entries(columns) as [key, label] (key)}
							<DropdownMenu.CheckboxItem
								bind:checked={shown[key as Column]}
								onSelect={(event) => event.preventDefault()}
							>
								{label}
							</DropdownMenu.CheckboxItem>
						{/each}
					</DropdownMenu.Group>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} size="sm" icon={iconDown}>
							Sort by {sorts[sort].toLowerCase()}
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content>
					<DropdownMenu.RadioGroup bind:value={() => sort, (value) => (sort = value as Sort)}>
						<DropdownMenu.Label>Sort by</DropdownMenu.Label>
						{#each Object.entries(sorts) as [key, label] (key)}
							<DropdownMenu.RadioItem value={key}>{label}</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
		<table>
			<thead>
				<tr>
					<th scope="col">Host</th>
					{#each Object.entries(columns) as [key, label] (key)}
						{#if shown[key as Column]}<th scope="col">{label}</th>{/if}
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each sorted as host (host)}
					<tr>
						<td class="name">{host.name}</td>
						{#each Object.keys(columns) as key (key)}
							{#if shown[key as Column]}<td>{host[key as Column]}</td>{/if}
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</Example>

	<Example title="Shortcuts">
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconDown}>Deployment</Button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				<DropdownMenu.Item href="#deployment-logs" shortcut="L">Open logs</DropdownMenu.Item>
				<DropdownMenu.Item shortcut={['Shift', 'R']}>Redeploy</DropdownMenu.Item>
				<DropdownMenu.Item shortcut={['Ctrl', 'C']}>Copy deployment ID</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item disabled shortcut={['Ctrl', 'Z']}>Roll back</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</Example>

	<Example title="In a dialog">
		<Dialog.Root bind:open={settingsOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Host settings</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Title>web-01 settings</Dialog.Title>
				<Dialog.Description>A new region applies after the next restart.</Dialog.Description>
				<div class="field">
					<span class="meta">Region</span>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props })}
								<Button {...props} icon={iconDown}>{region}</Button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content>
							<DropdownMenu.RadioGroup bind:value={region}>
								{#each regions as value (value)}
									<DropdownMenu.RadioItem {value}>{value}</DropdownMenu.RadioItem>
								{/each}
							</DropdownMenu.RadioGroup>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</div>
				<div class="actions">
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props}>Done</Button>
						{/snippet}
					</Dialog.Close>
				</div>
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Sidebar row action">
		<div class="frame" data-ring>
			<Sidebar.Root shortcut={false} breakpoint="0px">
				<Sidebar.Panel label="Hosts">
					<Sidebar.Content>
						<Sidebar.Group label="Hosts">
							<Sidebar.Menu>
								{#each hosts as host (host)}
									<Sidebar.Item>
										<Sidebar.Button
											href={`#host-${host.name}`}
											icon={iconServer}
											active={sidebarActive === host.name}
											onclick={() => (sidebarActive = host.name)}
										>
											{host.name}
											{#snippet badge()}{host.status}{/snippet}
										</Sidebar.Button>
										<Sidebar.Action>
											{@render rowMenu(host, `More for ${host.name}`)}
										</Sidebar.Action>
									</Sidebar.Item>
								{/each}
							</Sidebar.Menu>
						</Sidebar.Group>
					</Sidebar.Content>
				</Sidebar.Panel>
				<Sidebar.Inset>
					<p class="page">{sidebarActive}</p>
				</Sidebar.Inset>
			</Sidebar.Root>
		</div>
	</Example>
</ComponentPage>

<style>
	.list {
		display: grid;
		inline-size: 100%;
		max-inline-size: calc(var(--palta-space-12) * 8);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.list li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) max-content max-content;
		align-items: center;
		gap: var(--palta-space-4);
		min-block-size: var(--palta-row-h);
	}

	.list li.archived .name {
		color: var(--palta-color-content-tertiary);
	}

	.name {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.meta {
		color: var(--palta-color-content-tertiary);
		font-family: var(--palta-font-sans);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}

	.form {
		display: grid;
		gap: var(--palta-space-4);
	}

	.table-tools {
		display: flex;
		gap: var(--palta-space-2);
		inline-size: 100%;
	}

	table {
		inline-size: 100%;
		border-collapse: collapse;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	th {
		color: var(--palta-color-content-tertiary);
		font-weight: var(--palta-weight-medium);
		text-align: start;
	}

	th,
	td {
		padding-block: var(--palta-space-2);
		padding-inline: 0 var(--palta-space-4);
		box-shadow: inset 0 -1px 0 var(--palta-color-border-subtle);
	}

	.field {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-4);
	}

	.frame {
		inline-size: 100%;
		block-size: 22rem;
		overflow: hidden;
		border-radius: var(--palta-radius-lg);
		box-shadow: 0 0 0 1px var(--palta-color-border-subtle);
	}

	.frame :global(.palta-sidebar-root) {
		block-size: 100%;
	}

	.page {
		margin: 0;
		padding: var(--palta-space-4);
		color: var(--palta-color-content-secondary);
	}

	/*
	 * Forced colors drop the row lines, inset box shadows, so a 1px CanvasText line takes their
	 * place.
	 */
	@media (forced-colors: active) {
		th,
		td {
			position: relative;
		}

		th::after,
		td::after {
			position: absolute;
			inset-inline: 0;
			inset-block-end: 0;
			block-size: 1px;
			background-color: CanvasText;
			content: '';
			pointer-events: none;
		}
	}
</style>
