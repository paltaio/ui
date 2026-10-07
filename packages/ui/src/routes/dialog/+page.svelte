<script lang="ts">
	import { Button, Dialog, Icon, Kbd, ScrollArea, Tooltip, type DialogSide } from '#lib';
	import {
		iconActivity,
		iconBackup,
		iconClose,
		iconHome,
		iconMembers,
		iconServer,
		iconSettings,
		iconSnapshot
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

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

	let settingsOpen = $state(false);
	let addOpen = $state(false);
</script>

{#snippet header(title: string, description?: string)}
	<div class="heading">
		<Dialog.Title>{title}</Dialog.Title>
		{#if description}
			<Dialog.Description>{description}</Dialog.Description>
		{/if}
	</div>
{/snippet}

<!-- Last in the content, so focus starts on the first field; it shows in the top corner. -->
{#snippet corner()}
	<div class="corner">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props: tooltip })}
					<Dialog.Close>
						{#snippet child({ props })}
							<Button
								{...tooltip}
								{...props}
								variant="ghost"
								size="sm"
								icon={iconClose}
								aria-label="Close"
							/>
						{/snippet}
					</Dialog.Close>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>Close <Kbd>Esc</Kbd></Tooltip.Content>
		</Tooltip.Root>
	</div>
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
		<Dialog.Root bind:open={settingsOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconSettings}>Group settings</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				{@render header('Group settings', 'Applies to the 6 hosts in the group.')}
				<form
					class="form"
					onsubmit={(event) => {
						event.preventDefault();
						settingsOpen = false;
					}}
				>
					<label class="field">
						Name
						<input name="name" value="web" required />
					</label>
					<label class="field">
						Update window
						<select name="window">
							<option>Sunday 02:00 to 04:00</option>
							<option>Saturday 22:00 to 24:00</option>
							<option>Any night</option>
						</select>
					</label>
					<label class="check">
						<input type="checkbox" name="rollback" checked />
						Roll back a host that fails its health checks
					</label>
					<div class="actions">
						{@render cancel('Cancel')}
						<Button type="submit" variant="primary">Save</Button>
					</div>
				</form>
				{@render corner()}
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Long content">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Update policy</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content class="policy">
				{@render header('Update policy')}
				<ScrollArea class="scroll" label="Policy">
					<div class="prose">
						{#each policy as { title, text } (title)}
							<h3>{title}</h3>
							<p>{text}</p>
						{/each}
					</div>
				</ScrollArea>
				<div class="actions">
					{@render cancel('Done')}
				</div>
				{@render corner()}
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
				<Dialog.Content {side}>
					{@render header('Navigation')}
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
					{@render corner()}
				</Dialog.Content>
			</Dialog.Root>
		{/each}
	</Example>

	<Example title="Nested">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconSnapshot}>Snapshot schedules</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				{@render header('Snapshot schedules')}
				<ul class="schedules">
					{#each schedules as { name, when, keep } (name)}
						<li>
							<span class="name">{name}</span>
							<span class="meta">{when}, kept {keep}</span>
						</li>
					{/each}
				</ul>
				<div class="actions">
					<Dialog.Root bind:open={addOpen}>
						<Dialog.Trigger>
							{#snippet child({ props })}
								<Button {...props}>Add schedule</Button>
							{/snippet}
						</Dialog.Trigger>
						<Dialog.Content>
							{@render header('Add schedule')}
							<form
								class="form"
								onsubmit={(event) => {
									event.preventDefault();
									addOpen = false;
								}}
							>
								<label class="field">
									Name
									<input name="name" required />
								</label>
								<label class="field">
									Days to keep
									<input name="days" type="number" min="1" value="7" />
								</label>
								<div class="actions">
									{@render cancel('Cancel')}
									<Button type="submit" variant="primary">Add</Button>
								</div>
							</form>
							{@render corner()}
						</Dialog.Content>
					</Dialog.Root>
					{@render cancel('Done')}
				</div>
				{@render corner()}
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
				<Dialog.Content {duration} {easing}>
					{@render header(title, 'Opens and closes with the timing shown on its button.')}
					{@render corner()}
				</Dialog.Content>
			</Dialog.Root>
		{/each}
	</Example>
</ComponentPage>

<style>
	.heading {
		display: grid;
		gap: var(--palta-space-1);
		/* Room for the close button in the corner. */
		padding-inline-end: var(--palta-space-8);
	}

	.corner {
		position: absolute;
		inset-block-start: var(--palta-space-4);
		inset-inline-end: var(--palta-space-4);
	}

	.form {
		display: grid;
		gap: var(--palta-space-4);
	}

	.field {
		display: grid;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.field :is(input, select) {
		min-block-size: var(--palta-control-md);
		padding-inline: var(--palta-space-3);
		border: 0;
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-control-fill);
		box-shadow: var(--palta-shadow-raised);
		color: var(--palta-color-content-primary);
	}

	.check {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.check input {
		margin: 0;
		accent-color: var(--palta-color-accent);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}

	/* The scroll area takes the height left between the header and the buttons. */
	:global(.policy) {
		block-size: 32rem;
	}

	:global(.policy .scroll) {
		flex: 1 1 auto;
		margin-inline: calc(var(--palta-space-5) * -1);
	}

	.prose {
		display: grid;
		gap: var(--palta-space-2);
		padding-inline: var(--palta-space-5);
		color: var(--palta-color-content-secondary);
	}

	.prose h3 {
		margin: var(--palta-space-2) 0 0;
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-heading);
		line-height: var(--palta-leading-heading);
		font-weight: var(--palta-weight-strong);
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

	.nav a[aria-current='page'] {
		background-color: var(--palta-color-state-selected);
		color: var(--palta-color-content-primary);
	}

	.schedules {
		display: grid;
		gap: var(--palta-space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.schedules li {
		display: flex;
		justify-content: space-between;
		gap: var(--palta-space-4);
		padding: var(--palta-space-3);
		border-radius: var(--palta-radius-md);
		background-color: var(--palta-color-state-hover);
	}

	.name {
		font-weight: var(--palta-weight-medium);
	}

	.meta {
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
