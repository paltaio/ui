<script lang="ts">
	import { Button, Dialog, Field, Icon, Input, type DialogSide } from '#lib';
	import {
		iconActivity,
		iconBackup,
		iconHome,
		iconMembers,
		iconServer,
		iconSettings,
		iconSnapshot
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import DeploySheets from './DeploySheets.svelte';
	import DetailsSheet from './DetailsSheet.svelte';
	import EditGroupDialog from './EditGroupDialog.svelte';
	import ImportHostsDialog from './ImportHostsDialog.svelte';
	import NativeSelect from './NativeSelect.svelte';
	import './rows.css';

	const sides: DialogSide[] = ['top', 'right', 'bottom', 'left'];
	const navigation = [
		{ icon: iconHome, label: 'Overview' },
		{ icon: iconServer, label: 'Hosts' },
		{ icon: iconSnapshot, label: 'Snapshots' },
		{ icon: iconBackup, label: 'Backups' },
		{ icon: iconActivity, label: 'Activity' },
		{ icon: iconMembers, label: 'Members' },
		{ icon: iconSettings, label: 'Settings' }
	];
	const timings = [
		{ title: 'Default' },
		{ title: '600 ms, linear', duration: 600, easing: 'linear' }
	];
	const schedules = [
		{ name: 'Nightly', when: 'Every day at 02:00', keep: '14 days' },
		{ name: 'Weekly', when: 'Sundays at 03:00', keep: '12 weeks' }
	];
	const policy = [
		{
			title: 'Window',
			text: 'Updates install every Sunday between 02:00 and 04:00 local time. Each host restarts at most once in that window, and hosts in the same group restart one at a time, so a group keeps serving while one member is down.'
		},
		{
			title: 'Snapshots',
			text: 'Before an update, every host takes a snapshot of its system disk. Snapshots from updates are removed after seven days, unless a member pins one from the snapshot list.'
		},
		{
			title: 'Health checks',
			text: 'After the restart, each host runs the health checks of its group. A host that fails one rolls back to its snapshot, and the update is marked as failed for that host only. The rest of the group goes on.'
		},
		{
			title: 'Pausing',
			text: 'To skip a week, pause updates for the group before Saturday at 18:00. A paused group resumes on its own the following week. Pausing a group twice in a row needs an owner of the group.'
		},
		{
			title: 'Notices',
			text: 'Members of a group get a notice when its window starts and when it ends, with the hosts that updated, the ones that rolled back, and the ones that were skipped because they were offline.'
		},
		{
			title: 'Kernel updates',
			text: 'Kernel updates install in the same window. A host with a running live migration waits for it to finish, up to 30 minutes, then restarts. If the window ends first, the host updates the next week.'
		}
	];

	/** The settings dialog, its save error, and whether a save is set to fail. */
	const settings = $state({ open: false, error: '', fail: false });

	function saveSettings(event: SubmitEvent) {
		event.preventDefault();
		if (!settings.fail) {
			settings.open = false;
			return;
		}
		settings.error =
			'The group was not saved: 2 of the 6 hosts did not respond. Try again in a minute.';
	}
	let addOpen = $state(false);
	const uid = $props.id();
</script>

{#snippet saveError()}
	<p class="error" role="alert">{settings.error}</p>
{/snippet}

{#snippet cancel(label: string)}
	<Dialog.Close>
		{#snippet child({ props })}
			<Button {...props}>{label}</Button>
		{/snippet}
	</Dialog.Close>
{/snippet}

<ComponentPage name="Dialog" imports={['Button', 'Dialog']}>
	<Example title="Settings form">
		<Dialog.Root
			bind:open={settings.open}
			onOpenChange={(open) => {
				if (open) settings.error = '';
			}}
		>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconSettings}>Group settings</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content closeButton>
				<Dialog.Header>
					<Dialog.Title>Group settings</Dialog.Title>
					<Dialog.Description>Applies to the 6 hosts in the group.</Dialog.Description>
				</Dialog.Header>
				<Dialog.Body>
					<form id="{uid}-settings" class="form" onsubmit={saveSettings}>
						<Field label="Name" required>
							{#snippet child({ props })}
								<Input {...props} name="name" value="web" />
							{/snippet}
						</Field>
						<Field label="Update window">
							{#snippet child({ props })}
								<NativeSelect
									{props}
									name="window"
									options={['Sunday 02:00 to 04:00', 'Saturday 22:00 to 24:00', 'Any night']}
								/>
							{/snippet}
						</Field>
						<Field label="Roll back a host that fails its health checks">
							{#snippet child({ props })}
								<input {...props} type="checkbox" class="palta-checkbox" name="rollback" checked />
							{/snippet}
						</Field>
					</form>
				</Dialog.Body>
				<Dialog.Footer start={settings.error ? saveError : undefined}>
					{@render cancel('Cancel')}
					<Button type="submit" form="{uid}-settings" variant="primary">Save</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
		<Field label="Fail the save">
			{#snippet child({ props })}
				<input {...props} type="checkbox" class="palta-checkbox" bind:checked={settings.fail} />
			{/snippet}
		</Field>
	</Example>

	<Example title="Long content">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Update policy</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content height="fixed" closeButton>
				<Dialog.Header>
					<Dialog.Title>Update policy</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body label="Policy">
					<div class="prose">
						{#each policy as { title, text } (title)}
							<h3>{title}</h3>
							<p>{text}</p>
						{/each}
					</div>
				</Dialog.Body>
				<Dialog.Footer>
					{@render cancel('Done')}
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Sheet from each side">
		{#each sides as side (side)}
			<Dialog.Root>
				<Dialog.Trigger>
					{#snippet child({ props })}
						<Button {...props}>{side[0].toUpperCase() + side.slice(1)}</Button>
					{/snippet}
				</Dialog.Trigger>
				<Dialog.Content {side} handle closeButton>
					<Dialog.Title>Navigation</Dialog.Title>
					<nav aria-label="Sections" class={{ row: side === 'top' || side === 'bottom' }}>
						<ul class="nav">
							{#each navigation as { icon, label } (label)}
								<li>
									<a
										href="#{label.toLowerCase()}"
										aria-current={label === 'Hosts' ? 'page' : undefined}
									>
										<Icon {icon} />
										{label}
									</a>
								</li>
							{/each}
						</ul>
					</nav>
				</Dialog.Content>
			</Dialog.Root>
		{/each}
	</Example>

	<Example title="Bottom sheet with tabs">
		<DetailsSheet />
	</Example>

	<Example title="Form with header and footer">
		<EditGroupDialog />
	</Example>

	<Example title="Tabs with a fixed height">
		<ImportHostsDialog />
	</Example>

	<Example title="Sheets with header and footer">
		<DeploySheets />
	</Example>

	<Example title="Nested">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconSnapshot}>Snapshot schedules</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content closeButton>
				<Dialog.Header>
					<Dialog.Title>Snapshot schedules</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body>
					<ul class="dialog-rows">
						{#each schedules as { name, when, keep } (name)}
							<li>
								<span class="text name">{name}</span>
								<span class="meta">{when}, kept {keep}</span>
							</li>
						{/each}
					</ul>
				</Dialog.Body>
				<Dialog.Footer>
					{#snippet start()}
						<Dialog.Root bind:open={addOpen}>
							<Dialog.Trigger>
								{#snippet child({ props })}
									<Button {...props}>Add schedule</Button>
								{/snippet}
							</Dialog.Trigger>
							<Dialog.Content closeButton>
								<Dialog.Header>
									<Dialog.Title>Add schedule</Dialog.Title>
								</Dialog.Header>
								<Dialog.Body>
									<form
										id="{uid}-schedule"
										class="form"
										onsubmit={(event) => {
											event.preventDefault();
											addOpen = false;
										}}
									>
										<Field label="Name" required>
											{#snippet child({ props })}
												<Input {...props} name="name" />
											{/snippet}
										</Field>
										<Field label="Days to keep">
											{#snippet child({ props })}
												<Input {...props} name="days" type="number" min="1" value={7} />
											{/snippet}
										</Field>
									</form>
								</Dialog.Body>
								<Dialog.Footer>
									{@render cancel('Cancel')}
									<Button type="submit" form="{uid}-schedule" variant="primary">Add</Button>
								</Dialog.Footer>
							</Dialog.Content>
						</Dialog.Root>
					{/snippet}
					{@render cancel('Done')}
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Timing">
		{#each timings as { title, duration, easing } (title)}
			<Dialog.Root>
				<Dialog.Trigger>
					{#snippet child({ props })}
						<Button {...props}>{title}</Button>
					{/snippet}
				</Dialog.Trigger>
				<Dialog.Content {duration} {easing} closeButton>
					<Dialog.Title>{title}</Dialog.Title>
					<Dialog.Description
						>Opens and closes with the timing shown on its button.</Dialog.Description
					>
				</Dialog.Content>
			</Dialog.Root>
		{/each}
	</Example>
</ComponentPage>

<style>
	.form {
		display: grid;
		gap: var(--palta-space-4);
	}

	.error {
		color: var(--palta-color-status-danger);
	}

	.prose {
		display: grid;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
	}

	.prose h3 {
		margin: var(--palta-space-2) 0 0;
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-heading);
		line-height: var(--palta-leading-heading);
		font-weight: var(--palta-weight-strong);
	}

	.prose h3:first-child {
		margin-block-start: 0;
	}

	.nav {
		display: grid;
		gap: var(--palta-space-1);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.row .nav {
		display: flex;
		flex-wrap: wrap;
	}

	.nav a {
		position: relative;
		display: flex;
		align-items: center;
		gap: var(--palta-space-3);
		min-block-size: var(--palta-row-h);
		padding-inline: var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		color: var(--palta-color-content-secondary);
		text-decoration: none;
	}

	@media (hover: hover) {
		.nav a:hover {
			background-color: var(--palta-color-state-hover);
			color: var(--palta-color-content-primary);
		}
	}

	/* The ring sits inside the link, clear of its neighbors. */
	.nav a:focus-visible {
		outline-offset: var(--palta-focus-offset-inside);
	}

	/*
	 * The current link: a bar at its start, or under it in a row of links, clear of the focus ring
	 * inside the link.
	 */
	.nav a[aria-current='page'] {
		background-color: var(--palta-color-state-selected);
		color: var(--palta-color-content-primary);
	}

	.nav a[aria-current='page']::before {
		content: '';
		position: absolute;
		inset-block: var(--palta-space-2);
		inset-inline-start: calc(2 * var(--palta-focus-width));
		inline-size: 2px;
		border-radius: var(--palta-radius-full);
		background-color: var(--palta-color-accent);
	}

	.row .nav a[aria-current='page']::before {
		inset-block: auto calc(2 * var(--palta-focus-width));
		inset-inline: var(--palta-space-3);
		inline-size: auto;
		block-size: 2px;
	}

	@media (forced-colors: active) {
		.nav a[aria-current='page']::before {
			forced-color-adjust: none;
			background-color: Highlight;
		}
	}
</style>
