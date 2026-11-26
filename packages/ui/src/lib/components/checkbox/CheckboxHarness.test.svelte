<script lang="ts">
	import Field from '../field/Field.svelte';
	import Checkbox from './Checkbox.svelte';

	let {
		checked = $bindable(false),
		indeterminate = $bindable(false),
		onCheckedChange,
		size,
		description,
		error,
		required = false,
		disabled = false,
		reducedMotion = false,
		theme
	}: {
		checked?: boolean;
		indeterminate?: boolean;
		onCheckedChange?: (checked: boolean) => void;
		/** The size of the checkbox in the Field. */
		size?: 'sm' | 'md';
		description?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		reducedMotion?: boolean;
		theme?: string;
	} = $props();

	const submitted: string[] = $state([]);
</script>

<input aria-label="Start" />

<div
	data-rm={reducedMotion ? '' : undefined}
	data-theme={theme}
	style="display: grid; gap: 16px; inline-size: 320px; padding: 16px; background-color: var(--palta-color-surface-card)"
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
		<Field label="Roll back" {description} {error} {required}>
			{#snippet child({ props })}
				<Checkbox
					{...props}
					bind:checked
					bind:indeterminate
					{onCheckedChange}
					{size}
					{disabled}
					name="rollback"
					value="yes"
					data-testid="rollback"
				/>
			{/snippet}
		</Field>
		<label style="display: flex; gap: 8px; align-items: center">
			<Checkbox size="sm" name="notify" checked data-testid="notify" />
			Notify the owner
		</label>
	</form>
	<p data-testid="state">{checked} {indeterminate}</p>
	<p data-testid="submitted">{submitted.join(', ')}</p>
</div>
