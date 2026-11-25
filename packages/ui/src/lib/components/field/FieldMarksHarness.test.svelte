<!--
A form of Fields in a Config with `fieldMarks`, each Field with a test id: Project name (required),
Team (neither prop), Region (`optional`), Owner (`optional={false}`), a Checkbox Notify on failure
and a Switch Retry failed runs (neither prop), and a Checkbox Pause on errors (`optional`).
`nested` puts the form in an inner Config that sets no `fieldMarks`.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import Input from '../input/Input.svelte';
	import Switch from '../switch/Switch.svelte';
	import Field from './Field.svelte';

	let { fieldMarks, nested = false }: { fieldMarks?: 'required' | 'optional'; nested?: boolean } =
		$props();
</script>

{#snippet fields()}
	<form style="display: grid; gap: 16px; inline-size: 320px">
		<Field label="Project name" required data-testid="project">
			{#snippet child({ props })}
				<Input {...props} />
			{/snippet}
		</Field>
		<Field label="Team" data-testid="team">
			{#snippet child({ props })}
				<Input {...props} />
			{/snippet}
		</Field>
		<Field label="Region" optional data-testid="region">
			{#snippet child({ props })}
				<Input {...props} />
			{/snippet}
		</Field>
		<Field label="Owner" optional={false} data-testid="owner">
			{#snippet child({ props })}
				<Input {...props} />
			{/snippet}
		</Field>
		<Field label="Notify on failure" data-testid="notify">
			{#snippet child({ props })}
				<Checkbox {...props} />
			{/snippet}
		</Field>
		<Field label="Retry failed runs" data-testid="retry">
			{#snippet child({ props })}
				<Switch {...props} />
			{/snippet}
		</Field>
		<Field label="Pause on errors" optional data-testid="pause">
			{#snippet child({ props })}
				<Checkbox {...props} />
			{/snippet}
		</Field>
	</form>
{/snippet}

<Config {fieldMarks}>
	{#if nested}
		<Config>
			{@render fields()}
		</Config>
	{:else}
		{@render fields()}
	{/if}
</Config>
