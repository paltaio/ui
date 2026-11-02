<script lang="ts">
	import Field from '../field/Field.svelte';
	import Switch from './Switch.svelte';

	let {
		checked = $bindable(false),
		onCheckedChange,
		description,
		error,
		required = false,
		disabled = false,
		reducedMotion = false,
		shape,
		theme,
		surface = 'card'
	}: {
		checked?: boolean;
		onCheckedChange?: (checked: boolean) => void;
		description?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		reducedMotion?: boolean;
		shape?: 'rounded' | 'pill';
		theme?: string;
		surface?: 'card' | 'overlay';
	} = $props();

	const submitted: string[] = $state([]);
</script>

<input aria-label="Start" />

<div
	data-rm={reducedMotion ? '' : undefined}
	data-theme={theme}
	style="display: grid; gap: 16px; inline-size: 320px; padding: 16px"
	style:background-color={`var(--palta-color-surface-${surface})`}
>
	<form
		data-testid="form"
		style="display: grid; gap: 16px"
		onsubmit={(event) => {
			event.preventDefault();
			const data = new FormData(event.currentTarget);
			submitted.push([...data].map(([key, value]) => `${key}=${String(value)}`).join(' '));
		}}
	>
		<Field label="Allow egress" {description} {error} {required}>
			{#snippet child({ props })}
				<Switch
					{...props}
					bind:checked
					{onCheckedChange}
					{disabled}
					{shape}
					name="egress"
					value="yes"
					data-testid="egress"
				/>
			{/snippet}
		</Field>
		<label style="display: flex; gap: 8px; align-items: center">
			<Switch size="sm" name="notify" checked data-testid="notify" />
			Notify the owner
		</label>
	</form>
	<p data-testid="state">{checked}</p>
	<p data-testid="submitted">{submitted.join(', ')}</p>
</div>
