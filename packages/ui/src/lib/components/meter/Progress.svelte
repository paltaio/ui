<!--
@component
How far a task has got, as a thin bar from 0 to `max`. Without a `value` the task has no known end
and the bar sweeps. Named by `label` or by a visible label through `aria-labelledby`. Changes are
not announced: announce completion through a status region.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import { locate, percent } from './range.js';
	import type { BarProps } from './types.js';
	import './meter.css';

	type Props = BarProps & {
		/** Unset, the bar is indeterminate. */
		value?: number;
		/** Defaults to 100. */
		max?: number;
	};

	let {
		value,
		max = 100,
		label,
		valueText,
		smooth = false,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const range = $derived(
		value === undefined || !Number.isFinite(value) ? undefined : locate(value, 0, max)
	);
	const state = $derived(
		range === undefined ? 'indeterminate' : range.value === max ? 'complete' : 'loading'
	);
	const text = $derived(
		range === undefined
			? config.messages.loading
			: (valueText ?? percent(range.fraction, config.locale))
	);
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-meter', className]}
	style:--palta-meter-fraction={range?.fraction}
	data-slot="progress"
	data-state={state}
	data-smooth={smooth ? '' : undefined}
	data-empty={range?.fraction === 0 ? '' : undefined}
	role="progressbar"
	aria-label={label}
	aria-valuenow={range?.value}
	aria-valuemin={0}
	aria-valuemax={max}
	aria-valuetext={range === undefined ? undefined : text}
>
	<!--
		A new fill on entering or leaving the sweep: Firefox otherwise transitions `translate` from
		the swept position to the first value.
	-->
	{#key range === undefined}
		<span class="palta-meter-fill" data-slot="progress-fill"></span>
	{/key}
	<span class="palta-meter-text" data-slot="progress-text" role="presentation">{text}</span>
</div>
