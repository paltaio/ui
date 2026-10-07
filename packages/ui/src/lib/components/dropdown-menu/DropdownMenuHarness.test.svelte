<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import {
		iconArchive,
		iconDelete,
		iconMore,
		iconMove,
		iconPin,
		iconRename,
		iconServer
	} from '../../icons/index.js';
	import * as AlertDialog from '../alert-dialog/index.js';
	import Button from '../button/Button.svelte';
	import * as Dialog from '../dialog/index.js';
	import * as Sidebar from '../sidebar/index.js';
	import * as DropdownMenu from './index.js';
	import type { DropdownMenuAlign, DropdownMenuSide } from './types.js';

	let {
		open = $bindable(false),
		onOpenChange,
		scene = 'menu',
		into = 'stage',
		place = 'top',
		side,
		align,
		dir = 'ltr',
		duration,
		easing,
		reducedMotion = false,
		keepOpen = false,
		theme,
		inactive,
		second = false
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		/** Where the menu is: on the page, in an open dialog, or as a sidebar row action. */
		scene?: 'menu' | 'dialog' | 'sidebar' | 'long';
		/** `default` leaves `to` unset, so the content renders into document.body or the dialog. */
		into?: 'stage' | 'default';
		/** `bottom` puts the trigger at the bottom of the viewport. */
		place?: 'top' | 'bottom';
		side?: DropdownMenuSide;
		align?: DropdownMenuAlign;
		dir?: Direction;
		/** Without it motion is reduced. */
		duration?: number;
		easing?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		/** Makes Rename's onSelect keep the menu open. */
		keepOpen?: boolean;
		theme?: string;
		/** Makes the trigger loading or disabled. */
		inactive?: 'loading' | 'disabled';
		/** Renders a second menu, from a Filters button, beside the first. */
		second?: boolean;
	} = $props();

	let chosen: string[] = $state([]);
	let status = $state(true);
	let region = $state(false);
	let sort = $state('name');
	let deleteOpen = $state(false);
	let refreshes = $state(0);

	const choose = (name: string) => (event: Event) => {
		chosen.push(name);
		if (keepOpen && name === 'Rename') event.preventDefault();
	};

	const to = $derived(into === 'stage' ? '[data-testid="stage"]' : undefined);
	const hosts = Array.from(
		{ length: 40 },
		(_, index) => `host-${String(index + 1).padStart(2, '0')}`
	);
</script>

{#snippet trigger()}
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				loading={inactive === 'loading'}
				disabled={inactive === 'disabled'}
				data-testid="trigger">Actions</Button
			>
		{/snippet}
	</DropdownMenu.Trigger>
{/snippet}

{#snippet items()}
	<DropdownMenu.Item icon={iconPin} onSelect={choose('Pin')}>Pin</DropdownMenu.Item>
	<DropdownMenu.Item icon={iconRename} shortcut={['Ctrl', 'R']} onSelect={choose('Rename')}>
		Rename
	</DropdownMenu.Item>
	<DropdownMenu.Item disabled onSelect={choose('Restart')}>Restart</DropdownMenu.Item>
	<DropdownMenu.Item icon={iconArchive} onSelect={choose('Archive')}>Archive</DropdownMenu.Item>
	<DropdownMenu.Item href="#console" onSelect={choose('Open console')}
		>Open console</DropdownMenu.Item
	>
	<DropdownMenu.Sub>
		<DropdownMenu.SubTrigger icon={iconMove}>Move to group</DropdownMenu.SubTrigger>
		<DropdownMenu.SubContent {duration} {easing} data-testid="sub">
			<DropdownMenu.Item onSelect={choose('storefront')}>storefront</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={choose('billing-api')}>billing-api</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={choose('edge-cache')}>edge-cache</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={choose('staging')}>staging</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={choose('workers')}>workers</DropdownMenu.Item>
		</DropdownMenu.SubContent>
	</DropdownMenu.Sub>
	<DropdownMenu.Separator />
	<DropdownMenu.Group>
		<DropdownMenu.Label>Columns</DropdownMenu.Label>
		<DropdownMenu.CheckboxItem bind:checked={status}>Status</DropdownMenu.CheckboxItem>
		<DropdownMenu.CheckboxItem bind:checked={region}>Region</DropdownMenu.CheckboxItem>
	</DropdownMenu.Group>
	<DropdownMenu.Separator />
	<DropdownMenu.RadioGroup bind:value={sort}>
		<DropdownMenu.Label>Sort by</DropdownMenu.Label>
		<DropdownMenu.RadioItem value="name">Name</DropdownMenu.RadioItem>
		<DropdownMenu.RadioItem value="created">Created</DropdownMenu.RadioItem>
	</DropdownMenu.RadioGroup>
	<DropdownMenu.Separator />
	<DropdownMenu.Item
		icon={iconDelete}
		variant="danger"
		onSelect={(event) => {
			choose('Delete')(event);
			deleteOpen = true;
		}}
	>
		Delete...
	</DropdownMenu.Item>
{/snippet}

{#snippet menu()}
	<DropdownMenu.Root bind:open {onOpenChange}>
		{@render trigger()}
		<DropdownMenu.Content {side} {align} {duration} {easing} {to} data-testid="content">
			{#if scene === 'long'}
				{#each hosts as host (host)}
					<DropdownMenu.Item icon={iconServer} onSelect={choose(host)}>{host}</DropdownMenu.Item>
				{/each}
			{:else}
				{@render items()}
			{/if}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/snippet}

<button type="button" style="color: inherit; background: none" onclick={() => refreshes++}>
	Refresh
</button>
<input aria-label="Start" />

<Config {dir}>
	<div
		data-testid="stage"
		data-rm={duration === undefined || reducedMotion ? '' : undefined}
		data-theme={theme}
		{dir}
		style:padding-inline="var(--palta-space-12)"
	>
		{#if scene === 'dialog'}
			<Dialog.Root open>
				<Dialog.Content data-testid="dialog">
					<Dialog.Title>Host settings</Dialog.Title>
					<div>{@render menu()}</div>
				</Dialog.Content>
			</Dialog.Root>
		{:else if scene === 'sidebar'}
			<Sidebar.Root breakpoint="0px" style="block-size: 320px">
				<Sidebar.Panel>
					<Sidebar.Content>
						<Sidebar.Menu>
							<Sidebar.Item>
								<Sidebar.Button href="#web" icon={iconServer}>web-01</Sidebar.Button>
								<Sidebar.Action data-testid="action">
									<DropdownMenu.Root bind:open {onOpenChange}>
										<DropdownMenu.Trigger>
											{#snippet child({ props })}
												<Button
													{...props}
													size="sm"
													variant="ghost"
													icon={iconMore}
													aria-label="More for web-01"
												/>
											{/snippet}
										</DropdownMenu.Trigger>
										<DropdownMenu.Content {duration} {to} data-testid="content">
											<DropdownMenu.Item icon={iconPin} onSelect={choose('Pin')}
												>Pin</DropdownMenu.Item
											>
											<DropdownMenu.Item icon={iconRename} onSelect={choose('Rename')}>
												Rename
											</DropdownMenu.Item>
										</DropdownMenu.Content>
									</DropdownMenu.Root>
								</Sidebar.Action>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Content>
				</Sidebar.Panel>
				<Sidebar.Inset><p>Deployments</p></Sidebar.Inset>
			</Sidebar.Root>
		{:else}
			<div
				style:position={place === 'bottom' ? 'fixed' : undefined}
				style:inset-block-end={place === 'bottom' ? 'var(--palta-space-2)' : undefined}
			>
				{@render menu()}
				{#if second}
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props })}
								<Button {...props}>Filters</Button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content {duration} {to} data-testid="content-b">
							<DropdownMenu.Item>Running</DropdownMenu.Item>
							<DropdownMenu.Item>Stopped</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				{/if}
			</div>
		{/if}
		<!-- An unstyled button takes the engine's system colors. In a dark color scheme WebKit pairs
		white text with a light gray face, which fails the contrast check. -->
		<button type="button" style="color: inherit; background: none">After</button>

		<AlertDialog.Root bind:open={deleteOpen}>
			<AlertDialog.Content data-testid="alert">
				<AlertDialog.Title>Delete web-01?</AlertDialog.Title>
				<AlertDialog.Description>The host and its snapshots are removed.</AlertDialog.Description>
				<AlertDialog.Cancel style="color: inherit; background: none">Keep it</AlertDialog.Cancel>
				<AlertDialog.Action style="color: inherit; background: none">Delete host</AlertDialog.Action
				>
			</AlertDialog.Content>
		</AlertDialog.Root>
	</div>
</Config>

<p data-testid="chosen">{chosen.join(', ')}</p>
<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
<p data-testid="columns">{status ? 'status' : ''} {region ? 'region' : ''}</p>
<p data-testid="sort">{sort}</p>
<p data-testid="refreshes">{refreshes}</p>
