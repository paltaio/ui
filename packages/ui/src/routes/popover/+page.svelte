<script lang="ts">
	import { Button, Dialog, Field, Input, Popover, Select, type PopoverSide } from '#lib';
	import { iconEdit, iconFilter, iconStatusInfo } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const hosts = [
		{ name: 'web-01', status: 'running', region: 'eu-west' },
		{ name: 'web-02', status: 'running', region: 'us-east' },
		{ name: 'db-01', status: 'updating', region: 'eu-west' },
		{ name: 'cache-01', status: 'stopped', region: 'ap-south' },
		{ name: 'queue-01', status: 'running', region: 'ap-south' },
		{ name: 'batch-01', status: 'stopped', region: 'us-east' }
	];
	const statuses = [
		{ value: 'running', label: 'Running' },
		{ value: 'updating', label: 'Updating' },
		{ value: 'stopped', label: 'Stopped' }
	];
	const regions = [
		{ value: 'any', label: 'Any region' },
		{ value: 'eu-west', label: 'eu-west' },
		{ value: 'us-east', label: 'us-east' },
		{ value: 'ap-south', label: 'ap-south' }
	];

	interface Filters {
		statuses: string[];
		region: string;
	}

	const defaults: Filters = { statuses: statuses.map(({ value }) => value), region: 'any' };
	let applied: Filters = $state.raw({ ...defaults });
	const draft: Filters = $state({ ...defaults });
	let filtersOpen = $state(false);
	const shown = $derived(
		hosts.filter(
			(host) =>
				applied.statuses.includes(host.status) &&
				(applied.region === 'any' || host.region === applied.region)
		)
	);

	function apply(event: SubmitEvent) {
		event.preventDefault();
		applied = $state.snapshot(draft);
		filtersOpen = false;
	}

	const runs = [
		{
			id: '4812',
			job: 'Nightly backup',
			status: 'Succeeded',
			started: '02:00:14',
			duration: '6 m 12 s',
			transferred: '18.4 GB',
			cost: '$0.42',
			retries: 0
		},
		{
			id: '4811',
			job: 'Image sync',
			status: 'Failed',
			started: '01:30:02',
			duration: '41 s',
			transferred: '0.6 GB',
			cost: '$0.03',
			retries: 2
		},
		{
			id: '4809',
			job: 'Log rotation',
			status: 'Succeeded',
			started: '00:00:05',
			duration: '1 m 48 s',
			transferred: '2.1 GB',
			cost: '$0.07',
			retries: 0
		}
	];

	let hostName = $state('web-01');
	const rename: { open: boolean; draft: string; error?: string } = $state({
		open: false,
		draft: ''
	});

	function saveName(event: SubmitEvent) {
		event.preventDefault();
		const name = rename.draft.trim();
		if (!name) {
			rename.error = 'Enter a name.';
			return;
		}
		hostName = name;
		rename.open = false;
	}

	const sides: { side: PopoverSide; text: string }[] = [
		{ side: 'top', text: 'Above the trigger.' },
		{ side: 'right', text: 'Right of the trigger.' },
		{ side: 'bottom', text: 'Below the trigger.' },
		{ side: 'left', text: 'Left of the trigger.' }
	];

	const repeats = [
		{ value: 'daily', label: 'Every day' },
		{ value: 'weekdays', label: 'Weekdays' },
		{ value: 'sundays', label: 'Sundays' }
	];
	const times = ['00:00', '01:00', '02:00', '03:00', '04:00'].map((value) => ({
		value,
		label: value
	}));
	let schedule = $state.raw({ repeat: 'daily', time: '02:00' });
	const scheduleDraft = $state({ repeat: 'daily', time: '02:00' });
	let scheduleOpen = $state(false);
	const repeatLabel = $derived(repeats.find(({ value }) => value === schedule.repeat)?.label);
	const id = $props.id();
</script>

<ComponentPage name="Popover" imports={['Button', 'Field', 'Popover', 'Select']}>
	<Example title="Filter panel">
		<div class="column">
			<div class="toolbar">
				<Popover.Root
					bind:open={filtersOpen}
					onOpenChange={(open) => {
						if (open) Object.assign(draft, { ...applied, statuses: [...applied.statuses] });
					}}
				>
					<Popover.Trigger>
						{#snippet child({ props })}
							<Button {...props} size="sm" icon={iconFilter}>Filters</Button>
						{/snippet}
					</Popover.Trigger>
					<Popover.Content style="inline-size: 18rem">
						<Popover.Title>Filter hosts</Popover.Title>
						<form id={`${id}-filter`} class="form" onsubmit={apply}>
							<fieldset>
								<legend>Status</legend>
								{#each statuses as status (status.value)}
									<Field label={status.label}>
										{#snippet child({ props })}
											<input
												{...props}
												type="checkbox"
												class="palta-checkbox"
												name="status"
												value={status.value}
												bind:group={draft.statuses}
											/>
										{/snippet}
									</Field>
								{/each}
							</fieldset>
							<Field label="Region">
								{#snippet child({ props })}
									<Select.Root bind:value={draft.region} items={regions} name="region">
										<Select.Trigger {...props} />
										<Select.Content>
											{#each regions as region (region.value)}
												<Select.Item value={region.value}>{region.label}</Select.Item>
											{/each}
										</Select.Content>
									</Select.Root>
								{/snippet}
							</Field>
						</form>
						<Popover.Footer>
							<Button
								onclick={() =>
									Object.assign(draft, { ...defaults, statuses: [...defaults.statuses] })}
							>
								Reset
							</Button>
							<Button type="submit" form={`${id}-filter`} variant="primary">Apply</Button>
						</Popover.Footer>
					</Popover.Content>
				</Popover.Root>
				<p class="meta" role="status">{shown.length} of {hosts.length} hosts</p>
			</div>
			<ul class="list" aria-label="Hosts">
				{#each shown as host (host.name)}
					<li>
						<span class="mono">{host.name}</span>
						<span class="meta">{host.region}</span>
						<span class="meta">
							{statuses.find(({ value }) => value === host.status)?.label}
						</span>
					</li>
				{:else}
					<li class="meta">No hosts match. Reset the filters to see them all.</li>
				{/each}
			</ul>
		</div>
	</Example>

	<Example title="Detail card">
		<ul class="list" aria-label="Runs">
			{#each runs as run (run.id)}
				<li>
					<span>{run.job}</span>
					<span class="meta">{run.status}</span>
					<Popover.Root>
						<Popover.Trigger>
							{#snippet child({ props })}
								<Button
									{...props}
									size="sm"
									variant="ghost"
									icon={iconStatusInfo}
									aria-label={`Details of run ${run.id}`}
								/>
							{/snippet}
						</Popover.Trigger>
						<Popover.Content align="end">
							<Popover.Title>Run {run.id}</Popover.Title>
							<Popover.Description>{run.job}, started today at {run.started}.</Popover.Description>
							<dl class="details">
								<dt>Status</dt>
								<dd>{run.status}</dd>
								<dt>Duration</dt>
								<dd>{run.duration}</dd>
								<dt>Transferred</dt>
								<dd>{run.transferred}</dd>
								<dt>Cost</dt>
								<dd>{run.cost}</dd>
								<dt>Retries</dt>
								<dd>{run.retries}</dd>
							</dl>
						</Popover.Content>
					</Popover.Root>
				</li>
			{/each}
		</ul>
	</Example>

	<Example title="Inline rename">
		<div class="host">
			<span class="mono">{hostName}</span>
			<Popover.Root
				bind:open={rename.open}
				onOpenChange={(open) => {
					if (!open) return;
					rename.draft = hostName;
					rename.error = undefined;
				}}
			>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="sm"
							variant="ghost"
							icon={iconEdit}
							aria-label={`Rename ${hostName}`}
						/>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content aria-label={`Rename ${hostName}`} style="inline-size: 16rem">
					<form id={`${id}-rename`} class="form" onsubmit={saveName}>
						<Field label="Name" error={rename.error}>
							{#snippet child({ props })}
								<Input
									{...props}
									name="name"
									bind:value={rename.draft}
									autocomplete="off"
									autofocus
									onfocus={(event) => event.currentTarget.select()}
								/>
							{/snippet}
						</Field>
					</form>
					<Popover.Footer>
						<Popover.Close>
							{#snippet child({ props })}
								<Button {...props}>Cancel</Button>
							{/snippet}
						</Popover.Close>
						<Button type="submit" form={`${id}-rename`} variant="primary">Save</Button>
					</Popover.Footer>
				</Popover.Content>
			</Popover.Root>
		</div>
	</Example>

	<Example title="Sides">
		{#each sides as { side, text } (side)}
			<Popover.Root>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button {...props}>{side[0].toUpperCase() + side.slice(1)}</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content {side} aria-label="Placement">
					<p>{text} It flips to the other side when this one has no room.</p>
				</Popover.Content>
			</Popover.Root>
		{/each}
	</Example>

	<Example title="Inside a dialog">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Backup settings</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Backup settings</Dialog.Title>
					<Dialog.Description>Applies to every host in the storage group.</Dialog.Description>
				</Dialog.Header>
				<Dialog.Body>
					<div class="schedule">
						<div>
							<p class="label">Schedule</p>
							<p class="value">{repeatLabel} at {schedule.time}</p>
						</div>
						<Popover.Root
							bind:open={scheduleOpen}
							onOpenChange={(open) => {
								if (open) Object.assign(scheduleDraft, schedule);
							}}
						>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button {...props} size="sm">Change</Button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content align="end" style="inline-size: 18rem">
								<Popover.Title>Schedule</Popover.Title>
								<form
									id={`${id}-schedule`}
									class="form"
									onsubmit={(event) => {
										event.preventDefault();
										schedule = { ...scheduleDraft };
										scheduleOpen = false;
									}}
								>
									<Field label="Repeat">
										{#snippet child({ props })}
											<Select.Root bind:value={scheduleDraft.repeat} items={repeats} name="repeat">
												<Select.Trigger {...props} />
												<Select.Content>
													{#each repeats as item (item.value)}
														<Select.Item value={item.value}>{item.label}</Select.Item>
													{/each}
												</Select.Content>
											</Select.Root>
										{/snippet}
									</Field>
									<Field label="Start at">
										{#snippet child({ props })}
											<Select.Root bind:value={scheduleDraft.time} items={times} name="time">
												<Select.Trigger {...props} />
												<Select.Content>
													{#each times as item (item.value)}
														<Select.Item value={item.value}>{item.label}</Select.Item>
													{/each}
												</Select.Content>
											</Select.Root>
										{/snippet}
									</Field>
								</form>
								<Popover.Footer>
									<Popover.Close>
										{#snippet child({ props })}
											<Button {...props}>Cancel</Button>
										{/snippet}
									</Popover.Close>
									<Button type="submit" form={`${id}-schedule`} variant="primary">Apply</Button>
								</Popover.Footer>
							</Popover.Content>
						</Popover.Root>
					</div>
				</Dialog.Body>
				<Dialog.Footer>
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props}>Done</Button>
						{/snippet}
					</Dialog.Close>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: min(100%, 24rem);
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: var(--palta-space-3);
	}

	.list {
		display: grid;
		grid-template-columns: minmax(0, 1fr) max-content max-content;
		column-gap: var(--palta-space-4);
		inline-size: min(100%, 24rem);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.list li {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
		min-block-size: var(--palta-row-h);
	}

	.host {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
	}

	.mono {
		margin: 0;
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
	}

	.meta {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.form {
		display: grid;
		gap: var(--palta-space-4);
	}

	fieldset {
		display: grid;
		gap: var(--palta-space-2);
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-block-end: var(--palta-space-2);
		padding: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-weight: var(--palta-weight-medium);
	}

	.details {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: var(--palta-space-2) var(--palta-space-6);
		margin: 0;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	dt {
		color: var(--palta-color-content-tertiary);
	}

	dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
		text-align: end;
	}

	.schedule {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-4);
	}

	.value {
		margin: 0;
		font-variant-numeric: tabular-nums;
	}

	.label {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-weight: var(--palta-weight-medium);
	}
</style>
