<!--
@component
A measurement in a known range, as a thin bar: usage against a limit, a level, a share. Named by
`label` or by a visible label through `aria-labelledby`. `tone` colors the fill; color alone does
not carry meaning, so the visible text and `valueText` say what the tone flags.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import { locate, percent } from './range.js';
	import type { BarProps } from './types.js';
	import './meter.css';

	type Props = BarProps & {
		value: number;
		/** Defaults to 0. */
		min?: number;
		/** Defaults to 100. */
		max?: number;
		tone?: 'neutral' | 'warning' | 'danger';
	};

	let {
		value,
		min = 0,
		max = 100,
		label,
		valueText,
		smooth = false,
		tone = 'neutral',
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const range = $derived(locate(value, min, max));
	const text = $derived(valueText ?? percent(range.fraction, config.locale));
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-meter', className]}
	style:--palta-meter-fraction={range.fraction}
	data-slot="meter"
	data-tone={tone}
	data-smooth={smooth ? '' : undefined}
	data-empty={range.fraction === 0 ? '' : undefined}
	role="meter"
	aria-label={label}
	aria-valuenow={range.value}
	aria-valuemin={min}
	aria-valuemax={max}
	aria-valuetext={text}
>
	<span class="palta-meter-fill" data-slot="meter-fill"></span>
	<span class="palta-meter-text" data-slot="meter-text" role="presentation">{text}</span>
</div>
