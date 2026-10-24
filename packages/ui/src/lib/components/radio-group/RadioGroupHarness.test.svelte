<script lang="ts">
	import Field from '../field/Field.svelte';
	import * as RadioGroup from './index.js';
	import type { RadioGroupOrientation } from './types.js';

	let {
		value = $bindable(),
		onValueChange,
		name = 'effort',
		description,
		error,
		required = false,
		disabled = false,
		orientation,
		reducedMotion = false,
		dir = 'ltr',
		theme
	}: {
		value?: string;
		onValueChange?: (value: string) => void;
		name?: string;
		description?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		orientation?: RadioGroupOrientation;
		reducedMotion?: boolean;
		dir?: 'ltr' | 'rtl';
		theme?: string;
	} = $props();

	const submitted: string[] = $state([]);
</script>

<input aria-label="Start" />

<div
	data-rm={reducedMotion ? '' : undefined}
	data-theme={theme}
	{dir}
	style="display: grid; gap: 16px; inline-size: 360px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<form
		data-testid="form"
		style="display: grid; gap: 16px"
		onsubmit={(event) => {
			event.preventDefault();
			const data = new FormData(event.currentTarget);
			submitted.push([...data].map(([key, entry]) => `${key}=${String(entry)}`).join(' '));
		}}
	>
		<Field label="Effort" {description} {error} {required}>
			{#snippet child({ props })}
				<RadioGroup.Root
					{...props}
					bind:value
					{onValueChange}
					{name}
					{disabled}
					{orientation}
					data-testid="effort"
				>
					<RadioGroup.Item value="low">Low</RadioGroup.Item>
					<RadioGroup.Item value="medium">Medium</RadioGroup.Item>
					<RadioGroup.Item value="max" disabled>Max</RadioGroup.Item>
					<RadioGroup.Item value="high">High</RadioGroup.Item>
				</RadioGroup.Root>
			{/snippet}
		</Field>
		<RadioGroup.Root aria-label="Engine" data-testid="engine">
			<RadioGroup.Item value="default">Default engine</RadioGroup.Item>
			<div style="display: flex; gap: 8px; align-items: center">
				<RadioGroup.Item id="engine-local" value="local" />
				<label for="engine-local">Local engine</label>
			</div>
		</RadioGroup.Root>
	</form>
	<p data-testid="value">{value}</p>
	<p data-testid="submitted">{submitted.join(', ')}</p>
</div>
