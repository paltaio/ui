<!--
@component
The trigger of a date picker: a `<button role="combobox">` with the look of a `Select.Trigger`, a
calendar icon, the value or the placeholder, and the chevron. It opens the popover it is in.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { ClassValue } from 'svelte/elements';
	import { iconCalendar, iconDown } from '../../icons/index.js';
	import '../button/button.css';
	import Icon from '../icon/Icon.svelte';
	import '../input/input.css';
	import * as Popover from '../popover/index.js';
	import '../select/select.css';
	import type { DatePickerTriggerProps } from './shared.js';
	import './date-picker.css';

	interface Props extends DatePickerTriggerProps {
		/** The value as text, or `undefined` for the placeholder. */
		text: string | undefined;
		placeholder: string;
		/** The picker, which names the trigger's `data-slot` and its development warnings. */
		picker: 'DatePicker' | 'DateRangePicker';
		onopen: () => void;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		text,
		placeholder,
		picker,
		onopen,
		size = 'md',
		disabled = false,
		required = false,
		id,
		'aria-labelledby': labelledBy,
		'aria-describedby': describedBy,
		'aria-invalid': invalid,
		'aria-label': label,
		class: className,
		ref = $bindable(null)
	}: Props = $props();

	if (DEV) {
		$effect(() => {
			const labelled = ref instanceof HTMLButtonElement && ref.labels.length > 0;
			if (!labelledBy && !label && !labelled) {
				console.warn(
					`${picker}: the trigger needs a Field label, a <label>, aria-labelledby or aria-label`
				);
			}
		});
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' || event.ctrlKey || event.metaKey) return;
		event.preventDefault();
		onopen();
	}
</script>

<Popover.Trigger bind:ref>
	{#snippet child({ props })}
		<button
			{...props}
			type="button"
			role="combobox"
			{id}
			aria-labelledby={labelledBy}
			aria-describedby={describedBy}
			aria-invalid={invalid}
			aria-required={required ? 'true' : undefined}
			aria-label={label}
			{disabled}
			class={['palta-button', 'palta-select-trigger', 'palta-date-picker-trigger', className]}
			data-variant="soft"
			data-size={size}
			data-placeholder={text === undefined ? '' : undefined}
			data-disabled={disabled ? '' : undefined}
			data-slot={picker === 'DatePicker' ? 'date-picker-trigger' : 'date-range-picker-trigger'}
			{onkeydown}
		>
			<Icon icon={iconCalendar} class="palta-date-picker-icon" />
			<span class="palta-select-value" data-slot="date-picker-value">{text ?? placeholder}</span>
			<Icon icon={iconDown} class="palta-select-chevron" />
		</button>
	{/snippet}
</Popover.Trigger>
