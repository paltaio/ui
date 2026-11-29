<!--
@component
The From or To field of a custom range: a TimeField in minute steps, with the offset radios under it
for a time its day repeats, or a select of the day's UTC hours in hour steps.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import { dateFormat } from '../../format/intl.js';
	import Field from '../field/Field.svelte';
	import * as RadioGroup from '../radio-group/index.js';
	import * as Select from '../select/index.js';
	import TimeField from '../time-field/TimeField.svelte';
	import type { DraftTime } from './range-draft.svelte.js';
	import type { DateRangeStep } from './types.js';

	interface Props {
		field: DraftTime;
		label: string;
		step: DateRangeStep;
		zone: string;
		/** An error of the range shown on this field, such as an end before the start. */
		rangeError?: string;
	}

	let { field, label, step, zone, rangeError }: Props = $props();

	const config = getConfig();
	const disabled = $derived(field.day === null);
	const error = $derived(field.error ? config.messages[field.error] : rangeError);

	const hourFormat = (options: Intl.DateTimeFormatOptions = {}) =>
		dateFormat(config.locale, { hour: 'numeric', minute: '2-digit', timeZone: zone, ...options });

	/** The day's hours, with the UTC offset on both of two that read the same. */
	const options = $derived.by(() => {
		const labels = field.steps.map((t) => hourFormat().format(t));
		return field.steps.map((t, index) => ({
			value: String(t),
			label:
				labels.indexOf(labels[index]) === labels.lastIndexOf(labels[index])
					? labels[index]
					: hourFormat({ timeZoneName: 'shortOffset' }).format(t)
		}));
	});

	/** The UTC offset of an instant, such as "GMT-4". */
	const offsetName = (t: number) =>
		dateFormat(config.locale, { timeZone: zone, timeZoneName: 'shortOffset' })
			.formatToParts(t)
			.find((part) => part.type === 'timeZoneName')?.value ?? '';

	const offsetsOpen = $derived(step === 'minute' && !disabled && field.instants.length === 2);

	/** The radios last shown, which the closing row keeps on screen until it has closed. */
	let lastOffsets: { instants: number[]; value: string } | null = null;
	let leavingOffsets = $derived.by(() => {
		if (offsetsOpen) lastOffsets = { instants: field.instants, value: String(field.value) };
		return offsetsOpen ? null : lastOffsets;
	});

	function offsetsClosed(event: AnimationEvent) {
		if (event.target === event.currentTarget && event.animationName === 'palta-date-picker-close') {
			lastOffsets = null;
			leavingOffsets = null;
		}
	}
</script>

{#snippet offsetRadios(instants: number[], value: string, onValueChange?: (value: string) => void)}
	<!-- Without onValueChange they are the closing row's copy. -->
	<RadioGroup.Root
		inert={!onValueChange}
		aria-hidden={onValueChange ? undefined : 'true'}
		variant="segmented"
		size="sm"
		aria-label={config.messages.utcOffset}
		{value}
		{onValueChange}
	>
		{#each instants as instant (instant)}
			<RadioGroup.Item value={String(instant)}>{offsetName(instant)}</RadioGroup.Item>
		{/each}
	</RadioGroup.Root>
{/snippet}

<div class="palta-date-picker-time" data-slot="date-range-picker-time">
	<Field {label} {error}>
		{#snippet child({ props })}
			{#if step === 'minute'}
				<TimeField
					{...props}
					size="sm"
					class="palta-date-picker-field"
					{disabled}
					value={field.clock}
					onValueChange={(value) => field.setClock(value)}
				/>
			{:else}
				<Select.Root
					value={field.value === null ? undefined : String(field.value)}
					onValueChange={(value) => field.setInstant(Number(value))}
					items={options}
					{disabled}
				>
					<Select.Trigger {...props} size="sm" />
					<Select.Content>
						{#each options as option (option.value)}
							<Select.Item value={option.value}>{option.label}</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
			{/if}
		{/snippet}
	</Field>
	{#if step === 'minute'}
		<div
			class="palta-date-picker-offsets"
			data-slot="date-range-picker-offsets"
			data-state={offsetsOpen ? 'open' : 'closed'}
			data-leaving={leavingOffsets ? '' : undefined}
			onanimationend={offsetsClosed}
		>
			<div class="palta-date-picker-offsets-inner">
				{#if offsetsOpen}
					{@render offsetRadios(field.instants, String(field.value), (value) =>
						field.setOffset(Number(value))
					)}
				{:else if leavingOffsets}
					{@render offsetRadios(leavingOffsets.instants, leavingOffsets.value)}
				{/if}
			</div>
		</div>
	{/if}
</div>
