<!--
A meter in a 200px column. With `labelledby` a visible label names it; otherwise `label` does.
`extra` is spread on the meter after its own props. `set` changes the value and, with `later`,
`show` mounts the meter, both from inside the harness, so no style is read before the next frame.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import Meter from './Meter.svelte';

	let {
		value = 38.4,
		min,
		max,
		label = 'Weekly limit',
		labelledby = false,
		valueText,
		tone,
		locale,
		dir = 'ltr',
		reducedMotion = false,
		theme,
		thickness,
		smooth,
		later = false,
		extra = {}
	}: {
		value?: number;
		min?: number;
		max?: number;
		label?: string;
		labelledby?: boolean;
		valueText?: string;
		tone?: 'neutral' | 'warning' | 'danger';
		locale?: string;
		dir?: Direction;
		reducedMotion?: boolean;
		theme?: string;
		/** Sets `--palta-meter-thickness` on the column. */
		thickness?: string;
		smooth?: boolean;
		/** Leaves the meter out until `show` is called. */
		later?: boolean;
		extra?: Record<string, unknown>;
	} = $props();

	let ref: HTMLElement | null = $state(null);
	let assigned: number | undefined = $state();
	let shown = $state(false);
	const current = $derived(assigned ?? value);

	export function set(next: number) {
		assigned = next;
	}

	export function show() {
		shown = true;
	}
</script>

<Config {locale} {dir}>
	<div
		data-theme={theme}
		data-rm={reducedMotion ? '' : undefined}
		style="padding: 16px; background-color: var(--palta-color-surface-base)"
	>
		<div
			{dir}
			data-testid="column"
			style="inline-size: 200px"
			style:--palta-meter-thickness={thickness}
		>
			{#if later && !shown}
				<!-- Mounted by show. -->
			{:else if labelledby}
				<span id="meter-label">{label}</span>
				<Meter
					bind:ref
					aria-labelledby="meter-label"
					value={current}
					{smooth}
					{min}
					{max}
					{valueText}
					{tone}
					class="extra"
					data-testid="root"
					{...extra}
				/>
			{:else}
				<Meter
					bind:ref
					{label}
					value={current}
					{smooth}
					{min}
					{max}
					{valueText}
					{tone}
					class="extra"
					data-testid="root"
					{...extra}
				/>
			{/if}
		</div>
	</div>
</Config>

<p data-testid="ref">{ref?.tagName ?? ''}</p>
