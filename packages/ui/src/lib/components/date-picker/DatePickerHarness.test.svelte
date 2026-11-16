<script lang="ts">
	import Config from '../../config/Config.svelte';
	import Field from '../field/Field.svelte';
	import DatePicker from './DatePicker.svelte';
	import DateRangePicker from './DateRangePicker.svelte';
	import type { DatePickerValue, DatePreset, DateRangePickerValue } from './types.js';

	let {
		kind = 'date',
		value = $bindable(),
		range = $bindable(),
		onValueChange,
		onOpenChange,
		onClose,
		presets,
		required = false,
		error,
		disabled = false,
		now = Date.parse('2026-11-10T12:00:00Z')
	}: {
		kind?: 'date' | 'range';
		value?: DatePickerValue;
		range?: DateRangePickerValue;
		onValueChange?: (value: unknown) => void;
		onOpenChange?: (open: boolean) => void;
		/** Called with the bound value when the date picker reports closing. */
		onClose?: (value: DatePickerValue | undefined) => void;
		presets?: readonly DatePreset[];
		required?: boolean;
		error?: string;
		disabled?: boolean;
		now?: number;
	} = $props();

	const datePresets: DatePreset[] = [
		{ key: '30', label: '30 days' },
		{ key: '90', label: '90 days' },
		{ key: '365', label: '365 days' }
	];
	const rangePresets: DatePreset[] = [{ key: '', label: 'Any time' }];

	const shown = $derived.by(() => {
		if (kind === 'date') return value ? JSON.stringify(value) : 'none';
		return range ? JSON.stringify(range) : 'none';
	});
</script>

<input aria-label="Start" />

<Config {now}>
	{#if kind === 'date'}
		<Field
			label="Expires"
			description="A picked day expires at the end of that day."
			{error}
			{required}
		>
			{#snippet child({ props })}
				<DatePicker
					{...props}
					bind:value
					{onValueChange}
					onOpenChange={(open) => {
						onOpenChange?.(open);
						if (!open) onClose?.(value);
					}}
					presets={datePresets}
					{disabled}
				/>
			{/snippet}
		</Field>
	{:else}
		<DateRangePicker
			bind:value={range}
			{onValueChange}
			{onOpenChange}
			presets={presets ?? rangePresets}
			aria-label="Time range"
		/>
	{/if}
</Config>

<output data-testid="value">{shown}</output>
