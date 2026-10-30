<!--
@component
A count such as "3", or "99+" above `max`, in the `Config` locale's digits. Renders nothing for a
count under 1 or not finite. Hidden from assistive technology: say the count in the name of the
control or row it belongs to. Inside a `CountAnchor` it is a pill over the corner of an icon.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import type { CountBadgeTone } from './types.js';
	import './count-badge.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLSpanElement>,
		'class' | 'children' | 'role' | 'aria-label' | 'aria-labelledby' | 'aria-hidden'
	> {
		/** Rounded down. Nothing renders below 1. */
		count: number;
		/** The largest count shown. Above it the text is `max` followed by "+", such as "99+". */
		max?: number;
		tone?: CountBadgeTone;
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let {
		count,
		max = 99,
		tone = 'neutral',
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const value = $derived(Math.floor(count));
	const over = $derived(value > max);
	const text = $derived(
		over
			? config.messages.countOver.replace('{count}', formatCount(max, config.locale))
			: formatCount(value, config.locale)
	);
</script>

{#if Number.isFinite(value) && value >= 1}
	<span
		bind:this={ref}
		{...rest}
		class={['palta-count-badge', className]}
		data-slot="count-badge"
		data-tone={tone}
		data-over={over ? '' : undefined}
		aria-hidden="true">{text}</span
	>
{/if}
