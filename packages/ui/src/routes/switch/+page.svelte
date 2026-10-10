<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button, Field, Switch } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const settings = $state([
		{
			name: 'updates',
			label: 'Automatic updates',
			description: 'Hosts install security updates inside the update window.',
			checked: true
		},
		{
			name: 'egress',
			label: 'Outbound network access',
			description: 'Jobs can reach addresses outside the private network.',
			checked: false
		},
		{
			name: 'pause-idle',
			label: 'Pause idle sessions',
			description: 'A session idle for 30 minutes stops and keeps its state.',
			checked: true
		},
		{
			name: 'alerts',
			label: 'Email alerts',
			description: 'Sent to the project owners.',
			checked: false
		}
	]);
	const enabled = $derived(settings.filter(({ checked }) => checked).length);

	let on = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	function toggleAndBack() {
		clearTimeout(timer);
		on = !on;
		timer = setTimeout(() => (on = !on), 90);
	}

	onDestroy(() => clearTimeout(timer));
</script>

<ComponentPage name="Switch" imports={['Field', 'Switch']}>
	<Example title="Settings">
		<div class="column wide">
			{#each settings as setting (setting.name)}
				<Field label={setting.label} description={setting.description}>
					{#snippet child({ props })}
						<Switch {...props} name={setting.name} bind:checked={setting.checked} />
					{/snippet}
				</Field>
			{/each}
			<p class="status" role="status">{enabled} of {settings.length} on</p>
		</div>
	</Example>

	<Example title="Sizes">
		<div class="column">
			<Field label="Medium">
				{#snippet child({ props })}
					<Switch {...props} name="medium" checked />
				{/snippet}
			</Field>
			<Field label="Small">
				{#snippet child({ props })}
					<Switch {...props} size="sm" name="small" checked />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Disabled">
		<div class="column">
			<Field label="Audit log" description="Always on for this organization.">
				{#snippet child({ props })}
					<Switch {...props} name="audit" checked disabled />
				{/snippet}
			</Field>
			<Field label="Public link" description="Needs an owner role.">
				{#snippet child({ props })}
					<Switch {...props} name="public-link" disabled />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Motion">
		<div class="column">
			<Field label="Spring">
				{#snippet child({ props })}
					<Switch {...props} name="spring" bind:checked={on} />
				{/snippet}
			</Field>
			<div data-rm>
				<Field label="Reduced motion">
					{#snippet child({ props })}
						<Switch {...props} name="reduced" bind:checked={on} />
					{/snippet}
				</Field>
			</div>
			<div class="actions">
				<Button onclick={() => (on = !on)}>Toggle</Button>
				<Button onclick={toggleAndBack}>Toggle and turn back</Button>
			</div>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 20rem);
	}

	.wide {
		inline-size: min(100%, 26rem);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-2);
	}

	.status {
		margin: 0;
		color: var(--palta-color-content-secondary);
	}
</style>
