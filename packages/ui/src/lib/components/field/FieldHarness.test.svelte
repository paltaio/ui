<!-- One Field around the control named by `control`, followed by a second field. -->
<script lang="ts">
	import Input from '../input/Input.svelte';
	import Switch from '../switch/Switch.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import Field from './Field.svelte';

	let {
		control = 'input',
		label = 'Window',
		theme,
		description,
		error,
		required = false,
		quickDuration,
		reducedMotion = false
	}: {
		control?: 'input' | 'textarea' | 'select' | 'checkbox' | 'switch';
		label?: string;
		theme?: string;
		description?: string;
		error?: string;
		required?: boolean;
		/** Sets the quick duration token. */
		quickDuration?: string;
		reducedMotion?: boolean;
	} = $props();
</script>

<div
	data-theme={theme}
	data-rm={reducedMotion ? '' : undefined}
	style="display: grid; gap: 16px; inline-size: 320px"
	style:--palta-duration-quick={quickDuration}
>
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
			{:else if control === 'switch'}
				<Switch {...props} data-testid="control" />
			{:else}
				<input {...props} type="checkbox" class="palta-checkbox" data-testid="control" />
			{/if}
		{/snippet}
	</Field>
	<Input aria-label="Next" />
</div>
