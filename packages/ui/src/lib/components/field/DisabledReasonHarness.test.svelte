<!--
A disabled Input, a disabled Select and a disabled Switch, each in a Field whose description says
why.
-->
<script lang="ts">
	import Input from '../input/Input.svelte';
	import * as Select from '../select/index.js';
	import Switch from '../switch/Switch.svelte';
	import Field from './Field.svelte';
</script>

<div
	style="display: grid; gap: 16px; inline-size: 320px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Field
		label="Retention in days"
		description="Turn on backups to set the retention."
		data-testid="input"
	>
		{#snippet child({ props })}
			<Input {...props} type="number" value={7} disabled />
		{/snippet}
	</Field>
	<Field
		label="Backup window"
		description="Turn on backups to choose a window."
		data-testid="select"
	>
		{#snippet child({ props })}
			<Select.Root disabled>
				<Select.Trigger {...props} placeholder="Pick a window" />
				<Select.Content>
					<Select.Item value="night">Sunday 02:00 to 04:00</Select.Item>
				</Select.Content>
			</Select.Root>
		{/snippet}
	</Field>
	<Field
		label="Retry failed runs"
		description="Runs on this plan stop at the first failure."
		data-testid="switch"
	>
		{#snippet child({ props })}
			<Switch {...props} disabled />
		{/snippet}
	</Field>
</div>
