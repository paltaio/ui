<!--
A progress bar in a 200px column. With `labelledby` a visible label names it; otherwise `label`
does. Without `value` it is indeterminate. `set` changes the value and, with `later`, `show` mounts
the bar, both from inside the harness, so no style is read before the next frame.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import Progress from './Progress.svelte';

	let {
		value,
		max,
		label = 'Exporting logs',
		labelledby = false,
		valueText,
		dir = 'ltr',
		reducedMotion = false,
		theme,
		smooth,
		later = false
	}: {
		value?: number;
		max?: number;
		label?: string;
		labelledby?: boolean;
		valueText?: string;
		dir?: Direction;
		reducedMotion?: boolean;
		theme?: string;
		smooth?: boolean;
		/** Leaves the bar out until `show` is called. */
		later?: boolean;
	} = $props();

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

<Config {dir}>
	<div
		data-theme={theme}
		data-rm={reducedMotion ? '' : undefined}
		style="padding: 16px; background-color: var(--palta-color-surface-base)"
	>
		<div {dir} data-testid="column" style="inline-size: 200px">
			{#if later && !shown}
				<!-- Mounted by show. -->
			{:else if labelledby}
				<span id="progress-label">{label}</span>
				<Progress
					aria-labelledby="progress-label"
					value={current}
					{smooth}
					{max}
					{valueText}
					data-testid="root"
				/>
			{:else}
				<Progress {label} value={current} {smooth} {max} {valueText} data-testid="root" />
			{/if}
		</div>
	</div>
</Config>
