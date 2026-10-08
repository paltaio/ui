<!-- One Field around the control named by `control`, followed by a second field. -->
<script lang="ts">
	import Input from '../input/Input.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import Field from './Field.svelte';

	let {
		control = 'input',
		label = 'Window',
		theme,
		description,
		error,
		required = false
	}: {
		control?: 'input' | 'textarea' | 'select' | 'checkbox';
		label?: string;
		theme?: string;
		description?: string;
		error?: string;
		required?: boolean;
	} = $props();
</script>

<div data-theme={theme} style="display: grid; gap: 16px; inline-size: 320px">
	<Field {label} {description} {error} {required} data-testid="field">
		{#snippet child({ props })}
			{#if control === 'input'}
				<Input {...props} data-testid="control" />
			{:else if control === 'textarea'}
				<Textarea {...props} data-testid="control" />
			{:else if control === 'select'}
				<span class="palta-select">
					<select {...props} data-testid="control">
						<option>Sunday 02:00 to 04:00</option>
						<option>Any night</option>
					</select>
				</span>
			{:else}
				<input {...props} type="checkbox" class="palta-checkbox" data-testid="control" />
			{/if}
		{/snippet}
	</Field>
	<Input aria-label="Next" />
</div>
