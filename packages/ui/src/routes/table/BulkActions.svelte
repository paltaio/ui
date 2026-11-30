<!--
A bar over a plain table of hosts, its text on the table's. It holds a filter until hosts are
selected, then the bulk actions in the same place and at the same height. On a bar narrower than
32rem, where their labels do not fit, the actions and the clear button are icon-only buttons, and
each action gets a tooltip with its name. Clearing the selection, or an action that removes it,
sends focus to the select-all checkbox.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import {
		Button,
		Checkbox,
		DropdownMenu,
		Input,
		Table,
		Tooltip,
		type ButtonVariant,
		type DropdownMenuTriggerChildProps
	} from '#lib';
	import {
		iconClose,
		iconDelete,
		iconMove,
		iconRefresh,
		iconSearch,
		type IconData
	} from '#lib/icons/index.js';
	import { formatSize, regions, hostsWithIds, type HostWithId } from './hosts.js';
	import HostStatus from './HostStatus.svelte';

	let hosts: readonly HostWithId[] = $state.raw(hostsWithIds);
	let query = $state('');
	const shown = $derived(hosts.filter((host) => host.name.includes(query.trim().toLowerCase())));

	const selected = new SvelteSet<string>();
	const all = $derived(shown.length > 0 && shown.every((host) => selected.has(host.name)));
	const some = $derived(!all && shown.some((host) => selected.has(host.name)));
	const count = $derived(selected.size);

	/** The count the bulk content shows, kept while it fades out after the selection empties. */
	let shownCount = $state(0);

	function select(names: string[], on: boolean) {
		for (const name of names) {
			if (on) selected.add(name);
			else selected.delete(name);
		}
		if (selected.size > 0) shownCount = selected.size;
	}

	let selectAll: HTMLInputElement | null = $state(null);
	let message = $state('');

	const hostsText = (n: number) => (n === 1 ? '1 host' : `${n} hosts`);

	function clear() {
		selected.clear();
		selectAll?.focus();
	}

	function move(region: string) {
		hosts = hosts.map((host) => (selected.has(host.name) ? { ...host, region } : host));
		message = `Moved ${hostsText(selected.size)} to ${region}.`;
	}

	function remove() {
		message = `Deleted ${hostsText(selected.size)}.`;
		hosts = hosts.filter((host) => !selected.has(host.name));
		clear();
	}

	/**
	 * The bar's inline size, 0 until it is measured, and the root font size the 32rem limit is read
	 * in. An unmeasured bar is compact, so the server's page fits any width.
	 */
	let barWidth = $state(0);
	let rem = $state(16);
	onMount(() => {
		rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
	});
	const compact = $derived(barWidth < 32 * rem);
</script>

<!--
An action's button: icon-only with a tooltip of its name on a compact bar, with its name as its
text otherwise. `menu` holds the props of a menu trigger the button also is.
-->
{#snippet action(
	name: string,
	icon: IconData,
	variant: ButtonVariant | undefined,
	onclick: (() => void) | undefined,
	menu: Partial<DropdownMenuTriggerChildProps> = {}
)}
	{#if compact}
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} {...menu} size="sm" {variant} {icon} aria-label={name} {onclick} />
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>{name}</Tooltip.Content>
		</Tooltip.Root>
	{:else}
		<Button {...menu} size="sm" {variant} {icon} {onclick}>{name}</Button>
	{/if}
{/snippet}

<div class="bulk">
	<div class="bar" data-state={count > 0 ? 'bulk' : 'idle'} bind:clientWidth={barWidth}>
		<div class="idle" inert={count > 0}>
			<div class="filter">
				<Input
					bind:value={query}
					type="search"
					size="sm"
					icon={iconSearch}
					placeholder="Filter by name"
					aria-label="Filter hosts"
				/>
			</div>
		</div>
		<div class="bulk-content" inert={count === 0}>
			<span class="count" aria-hidden="true">{shownCount} selected</span>
			<div class="actions">
				{@render action('Restart', iconRefresh, undefined, () => {
					message = `Restarting ${hostsText(selected.size)}.`;
				})}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							{@render action('Move', iconMove, undefined, undefined, props)}
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content>
						{#each regions as region (region)}
							<DropdownMenu.Item onSelect={() => move(region)}>{region}</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				{@render action('Delete', iconDelete, 'danger', remove)}
			</div>
			{#if compact}
				<Button
					size="sm"
					variant="ghost"
					icon={iconClose}
					class="clear"
					aria-label="Clear selection"
					onclick={clear}
				/>
			{:else}
				<Button size="sm" variant="ghost" icon={iconClose} class="clear" onclick={clear}>
					Clear selection
				</Button>
			{/if}
		</div>
	</div>
	<span class="visually-hidden" role="status">{count > 0 ? `${count} selected` : ''}</span>
	<Table.Root aria-label="Hosts" variant="plain">
		<Table.Header>
			<Table.Row>
				<Table.Head>
					<Checkbox
						bind:ref={selectAll}
						aria-label="Select all hosts"
						checked={all}
						indeterminate={some}
						onCheckedChange={(on) =>
							select(
								shown.map((host) => host.name),
								on
							)}
					/>
				</Table.Head>
				<Table.Head>Name</Table.Head>
				<Table.Head class="wide-only">Region</Table.Head>
				<Table.Head>Status</Table.Head>
				<Table.Head class="wide-only" type="number">Size</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each shown as host (host.name)}
				<Table.Row selected={selected.has(host.name)}>
					<Table.Cell>
						<Checkbox
							aria-label={`Select ${host.name}`}
							checked={selected.has(host.name)}
							onCheckedChange={(on) => select([host.name], on)}
						/>
					</Table.Cell>
					<Table.Cell title={host.name}><span class="name">{host.name}</span></Table.Cell>
					<Table.Cell class="wide-only">{host.region}</Table.Cell>
					<Table.Cell>
						<HostStatus status={host.status} />
					</Table.Cell>
					<Table.Cell class="wide-only" type="number">{formatSize(host.size)}</Table.Cell>
				</Table.Row>
			{:else}
				<Table.Empty>
					{#if hosts.length === 0}
						<p>Every host is deleted. Reload the page to get them back.</p>
					{:else}
						<p>No hosts match "{query.trim()}".</p>
						<Button size="sm" onclick={() => (query = '')}>Clear filter</Button>
					{/if}
				</Table.Empty>
			{/each}
		</Table.Body>
	</Table.Root>
	<p class="status" role="status">{message}</p>
</div>

<style>
	.bulk {
		container-type: inline-size;
		display: grid;
		inline-size: 100%;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--palta-space-2);
	}

	.bar {
		display: grid;
		align-items: center;
		min-block-size: var(--palta-control-md);
	}

	.bar > * {
		display: flex;
		grid-area: 1 / 1;
		align-items: center;
		gap: var(--palta-space-2);
		min-inline-size: 0;
		transition:
			opacity var(--palta-duration-quick) var(--palta-ease-standard),
			visibility 0s;
	}

	/* The content going out stays visible until it has faded; the one coming in shows at once. */
	.bar[data-state='bulk'] > .idle,
	.bar[data-state='idle'] > .bulk-content {
		visibility: hidden;
		opacity: 0;
		transition:
			opacity var(--palta-duration-quick) var(--palta-ease-standard),
			visibility 0s var(--palta-duration-quick);
	}

	.count {
		flex: none;
		font-variant-numeric: tabular-nums;
	}

	.actions {
		display: flex;
		gap: var(--palta-space-2);
	}

	.bar :global(.clear) {
		flex: none;
		margin-inline-start: auto;
	}

	.filter {
		inline-size: min(100%, 16rem);
	}

	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/*
	 * A long name stops at 12rem with an ellipsis and a narrow table hides the region and the size,
	 * so the table fits a phone without scrolling sideways.
	 */
	.name {
		display: block;
		max-inline-size: 12rem;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	@container (inline-size < 30rem) {
		.bulk :global(.wide-only) {
			display: none;
		}
	}

	p {
		margin: 0;
	}

	.status {
		min-block-size: var(--palta-leading-body);
		color: var(--palta-color-content-secondary);
	}
</style>
