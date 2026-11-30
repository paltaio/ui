<script lang="ts">
	import { Button, Card, Checkbox, Field } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const alerts = [
		{ value: 'deploy-failed', label: 'Deploy failed' },
		{ value: 'backup-failed', label: 'Backup failed' },
		{ value: 'disk-full', label: 'Disk over 90% full' },
		{ value: 'new-sign-in', label: 'Sign-in from a new device' }
	];
	let selected: string[] = $state(['deploy-failed', 'backup-failed']);
	const all = $derived(selected.length === alerts.length);
	const some = $derived(selected.length > 0 && !all);

	let snapshot = $state(false);
	const snapshotError = $derived(snapshot ? undefined : 'Volumes with data need a final snapshot.');

	let submitted = $state('');

	const statuses = [
		{ value: 'queued', label: 'Queued', checked: true },
		{ value: 'running', label: 'Running', checked: true },
		{ value: 'failed', label: 'Failed' },
		{ value: 'cancelled', label: 'Cancelled' }
	];

	function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		const data = new FormData(event.currentTarget as HTMLFormElement);
		submitted = [...data].map(([key, value]) => `${key}=${String(value)}`).join('&');
	}
</script>

{#snippet filterList()}
	<fieldset class="group">
		<legend>Status</legend>
		{#each statuses as status (status.value)}
			<label class="option">
				<Checkbox name="status" value={status.value} checked={status.checked} />
				{status.label}
			</label>
		{/each}
	</fieldset>
{/snippet}

<ComponentPage name="Checkbox" imports={['Checkbox', 'Field']}>
	<Example title="Sizes">
		<div class="column">
			<Field label="Medium">
				{#snippet child({ props })}
					<Checkbox {...props} name="medium" checked />
				{/snippet}
			</Field>
			<Field label="Small">
				{#snippet child({ props })}
					<Checkbox {...props} size="sm" name="small" checked />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Select all">
		<fieldset class="column">
			<legend>Email me when</legend>
			<Field label="Any of these happens">
				{#snippet child({ props })}
					<Checkbox
						{...props}
						checked={all}
						indeterminate={some}
						onCheckedChange={(checked) =>
							(selected = checked ? alerts.map(({ value }) => value) : [])}
					/>
				{/snippet}
			</Field>
			<div class="nested">
				{#each alerts as alert (alert.value)}
					<Field label={alert.label}>
						{#snippet child({ props })}
							<Checkbox
								{...props}
								name="alerts"
								value={alert.value}
								checked={selected.includes(alert.value)}
								onCheckedChange={(checked) =>
									(selected = checked
										? [...selected, alert.value]
										: selected.filter((value) => value !== alert.value))}
							/>
						{/snippet}
					</Field>
				{/each}
			</div>
		</fieldset>
	</Example>

	<Example title="Error in a field">
		<div class="column">
			<Field
				label="Take a final snapshot"
				description="The volume is deleted after the snapshot finishes."
				error={snapshotError}
			>
				{#snippet child({ props })}
					<Checkbox {...props} bind:checked={snapshot} name="final-snapshot" />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Disabled">
		<div class="column">
			<Field label="Encrypt at rest" description="Set by the organization.">
				{#snippet child({ props })}
					<Checkbox {...props} name="encrypt" checked disabled />
				{/snippet}
			</Field>
			<Field label="Public read access" description="Needs an owner role.">
				{#snippet child({ props })}
					<Checkbox {...props} name="public" disabled />
				{/snippet}
			</Field>
			<Field label="All regions">
				{#snippet child({ props })}
					<Checkbox {...props} name="all-regions" indeterminate disabled />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Filter list">
		<div class="surfaces">
			{@render filterList()}
			<Card.Root>
				<Card.Section>{@render filterList()}</Card.Section>
			</Card.Root>
		</div>
	</Example>

	<Example title="Form">
		<form class="column" {onsubmit} onreset={() => (submitted = '')}>
			<Card.Root>
				<Card.Section>
					<div class="fields">
						<fieldset class="group">
							<legend>Weekly report</legend>
							<Field label="Usage by project">
								{#snippet child({ props })}
									<Checkbox {...props} name="report" value="usage" checked />
								{/snippet}
							</Field>
							<Field label="Failed runs">
								{#snippet child({ props })}
									<Checkbox {...props} name="report" value="failures" checked />
								{/snippet}
							</Field>
							<Field label="Cost estimate">
								{#snippet child({ props })}
									<Checkbox {...props} name="report" value="cost" />
								{/snippet}
							</Field>
						</fieldset>
						<Field label="I agree to the data retention terms" required>
							{#snippet child({ props })}
								<Checkbox {...props} name="terms" value="agreed" />
							{/snippet}
						</Field>
					</div>
				</Card.Section>
				<Card.Footer>
					<Button size="sm" type="reset">Reset</Button>
					<Button size="sm" type="submit" variant="primary">Save</Button>
				</Card.Footer>
			</Card.Root>
			<p class="status" role="status">
				{#if submitted}Submitted <code>{submitted}</code>{/if}
			</p>
		</form>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: min(100%, 20rem);
	}

	.fields {
		display: grid;
		gap: var(--palta-space-3);
	}

	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}

	.group {
		display: grid;
		gap: var(--palta-space-2);
	}

	legend {
		margin-block-end: var(--palta-space-3);
		padding: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
		font-weight: var(--palta-weight-medium);
	}

	.surfaces {
		display: grid;
		gap: var(--palta-space-6);
		inline-size: min(100%, 20rem);
	}

	.option {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		cursor: pointer;
	}

	.nested {
		display: grid;
		gap: var(--palta-space-2);
		padding-inline-start: var(--palta-space-6);
	}

	.status {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}

	code {
		color: var(--palta-color-content-primary);
		font-size: var(--palta-text-mono);
		line-height: var(--palta-leading-mono);
		overflow-wrap: anywhere;
	}
</style>
