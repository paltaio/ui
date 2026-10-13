<!-- A CodeInput in a Field in a form, with its bound value printed under it. -->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import Field from '../field/Field.svelte';
	import CodeInput from './CodeInput.svelte';
	import type { CodeInputCharset } from './types.js';

	let {
		value = $bindable(''),
		onValueChange,
		onsubmit,
		charset = 'base32',
		length = 8,
		group = 4,
		name = 'code',
		placeholder,
		autocomplete,
		description,
		error,
		required = false,
		disabled = false,
		theme
	}: {
		value?: string;
		onValueChange?: (value: string) => void;
		onsubmit?: (data: FormData) => void;
		charset?: CodeInputCharset;
		length?: number;
		group?: number;
		name?: string;
		placeholder?: string;
		autocomplete?: 'one-time-code' | 'off';
		description?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		theme?: string;
	} = $props();
</script>

<form
	data-theme={theme}
	style="display: grid; gap: 16px; inline-size: 320px; padding: 16px; background-color: var(--palta-color-surface-card)"
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit?.(new FormData(event.currentTarget));
	}}
>
	<Field label="Pairing code" {description} {error} {required}>
		{#snippet child({ props })}
			<CodeInput
				{...props}
				bind:value
				{onValueChange}
				{charset}
				{length}
				{group}
				{name}
				{placeholder}
				{autocomplete}
				{disabled}
			/>
		{/snippet}
	</Field>
	<p data-testid="value">{value}</p>
	<Button type="submit">Pair</Button>
</form>
