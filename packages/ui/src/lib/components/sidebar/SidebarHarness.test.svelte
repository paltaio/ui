<script module lang="ts">
	export const long = 'Migrate the billing database to the new storage pool in the second region';
	export const restore = 'Restore snapshot nightly-0612 to the database hosts in the second region';
</script>

<script lang="ts">
	import type { MouseEventHandler } from 'svelte/elements';
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import {
		iconActivity,
		iconCompose,
		iconHome,
		iconMembers,
		iconMore,
		iconServer
	} from '../../icons/index.js';
	import Region from '../../keys/Region.test.svelte';
	import Button from '../button/Button.svelte';
	import * as Card from '../card/index.js';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import * as Sidebar from './index.js';

	let {
		open = $bindable(true),
		onOpenChange,
		sheetOpen = $bindable(false),
		onSheetOpenChange,
		shortcut,
		breakpoint = '0px',
		token,
		panelDuration,
		dir = 'ltr',
		duration,
		easing,
		reducedMotion = false,
		theme,
		density,
		actionOpen = false,
		triggerClick,
		loading = false,
		height = '480px',
		cover = false,
		footerGroups,
		onAppKey
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		sheetOpen?: boolean;
		onSheetOpenChange?: (open: boolean) => void;
		shortcut?: string | false;
		/** `null` reads the breakpoint token. */
		breakpoint?: string | null;
		/** Sets `--palta-breakpoint-sidebar`. */
		token?: string;
		/** Sets the panel duration token. Without it or `duration` motion is reduced. */
		panelDuration?: string;
		dir?: Direction;
		duration?: number;
		easing?: string;
		/** Reduces motion even when a duration is set. */
		reducedMotion?: boolean;
		theme?: string;
		density?: 'comfortable' | 'compact';
		/** Marks the first row's action as an open menu trigger. */
		actionOpen?: boolean;
		/** The `onclick` of the default trigger. */
		triggerClick?: MouseEventHandler<HTMLButtonElement>;
		/** Renders the trigger as a loading `Button` through `child`. */
		loading?: boolean;
		/** The block size of the root. */
		height?: string;
		/** Puts a card with a tall section, then room to scroll it out of view, at the end of the inset. */
		cover?: boolean;
		/** Starts the footer with a group "Appearance", plain or collapsible, then a group "Help". */
		footerGroups?: 'plain' | 'collapsible';
		/** Binds `mod+k` inside the panel's content, in the app's scope, reporting here. */
		onAppKey?: (name: string) => void;
	} = $props();
</script>

<input aria-label="Search" />

<Config {dir}>
	<div
		{dir}
		data-testid="page"
		data-theme={theme}
		data-density={density}
		data-rm={(duration === undefined && panelDuration === undefined) || reducedMotion
			? ''
			: undefined}
		style:--palta-breakpoint-sidebar={token}
		style:--palta-duration-panel={panelDuration}
	>
		<Sidebar.Root
			bind:open
			{onOpenChange}
			bind:sheetOpen
			{onSheetOpenChange}
			{shortcut}
			breakpoint={breakpoint ?? undefined}
			data-testid="root"
			style={`block-size: ${height}`}
		>
			<Sidebar.Panel {duration} {easing} data-testid="panel">
				<Sidebar.Header>
					<Sidebar.Menu>
						<Sidebar.Item>
							<Sidebar.Button href="#overview" icon={iconHome}>Overview</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
					<input aria-label="Filter" style="color: inherit; background: none" />
				</Sidebar.Header>
				<Sidebar.Content>
					{#if onAppKey}
						<Region onFire={onAppKey} bindings={[{ name: 'palette', shortcut: 'mod+k' }]} />
					{/if}
					<p data-testid="synced">Synced 2m ago</p>
					<Sidebar.Group label="Deployments" collapsible>
						{#snippet action()}
							<Button size="sm" variant="ghost" icon={iconCompose} aria-label="New deployment" />
						{/snippet}
						<Sidebar.Menu>
							<Sidebar.Item>
								<Sidebar.Button href="#web" icon={iconServer} active aria-describedby="row-note">
									Deploy web-01
									{#snippet badge()}
										<StatusBadge status="info">Running</StatusBadge>
									{/snippet}
								</Sidebar.Button>
								<Sidebar.Action>
									<Button
										size="sm"
										variant="ghost"
										icon={iconMore}
										aria-label="More for web-01"
										data-state={actionOpen ? 'open' : undefined}
									/>
								</Sidebar.Action>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button href="#long" icon={iconServer}>{long}</Sidebar.Button>
								<Sidebar.Action>
									<Button size="sm" variant="ghost" icon={iconMore} aria-label="More for billing" />
								</Sidebar.Action>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button href="#restore" icon={iconServer}>
									{restore}
									{#snippet badge()}2m{/snippet}
								</Sidebar.Button>
								<Sidebar.Action>
									<Button size="sm" variant="ghost" icon={iconMore} aria-label="More for restore" />
								</Sidebar.Action>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button href="#archived" icon={iconServer} disabled>
									Archived
								</Sidebar.Button>
							</Sidebar.Item>
							<Sidebar.Item>
								<Sidebar.Button icon={iconActivity} active>Activity</Sidebar.Button>
							</Sidebar.Item>
						</Sidebar.Menu>
					</Sidebar.Group>
				</Sidebar.Content>
				<Sidebar.Footer>
					{#if footerGroups}
						<Sidebar.Group label="Appearance" collapsible={footerGroups === 'collapsible'}>
							<Sidebar.Menu>
								<Sidebar.Item>
									<Sidebar.Button icon={iconActivity}>Theme</Sidebar.Button>
								</Sidebar.Item>
							</Sidebar.Menu>
						</Sidebar.Group>
						<Sidebar.Group label="Help">
							<Sidebar.Menu>
								<Sidebar.Item>
									<Sidebar.Button icon={iconMembers}>Docs</Sidebar.Button>
								</Sidebar.Item>
							</Sidebar.Menu>
						</Sidebar.Group>
					{/if}
					<Sidebar.Menu>
						<Sidebar.Item>
							<Sidebar.Button icon={iconMembers}>Account</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
				</Sidebar.Footer>
			</Sidebar.Panel>
			<Sidebar.Inset data-testid="inset">
				{#if loading}
					<Sidebar.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								size="sm"
								variant="ghost"
								icon={iconMore}
								aria-label="Toggle sidebar"
								loading
							/>
						{/snippet}
					</Sidebar.Trigger>
				{:else}
					<Sidebar.Trigger onclick={triggerClick} />
				{/if}
				<!-- Unstyled fields take the engine's system colors, which fail the contrast check in
				WebKit's dark color scheme. -->
				<textarea aria-label="Notes" style="color: inherit; background: none"></textarea>
				<div
					contenteditable="true"
					role="textbox"
					tabindex="0"
					aria-label="Editor"
					style="min-block-size: 1lh"
				></div>
				<label><input type="checkbox" /> Done</label>
				<p id="row-note">Builds from main</p>
				{#if cover}
					<div style="padding-inline: var(--palta-space-8)">
						<Card.Root data-testid="cover">
							<Card.Section style="block-size: 320px" />
						</Card.Root>
					</div>
					<div style="block-size: 1000px"></div>
				{/if}
			</Sidebar.Inset>
		</Sidebar.Root>
	</div>
</Config>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
<p data-testid="sheet-state">{sheetOpen ? 'Sheet open' : 'Sheet closed'}</p>
