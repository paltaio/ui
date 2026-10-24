<script lang="ts">
	import type { MouseEventHandler } from 'svelte/elements';
	import { iconFilter } from '../../icons/index.js';
	import Toggle from './Toggle.svelte';

	let {
		pressed = $bindable(false),
		onPressedChange,
		onclick,
		theme
	}: {
		pressed?: boolean;
		onPressedChange?: (pressed: boolean) => void;
		onclick?: MouseEventHandler<HTMLButtonElement>;
		theme?: string;
	} = $props();
</script>

<div
	data-theme={theme}
	style="display: grid; gap: 16px; justify-items: start; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Toggle bind:pressed {onPressedChange} {onclick} icon={iconFilter}>Waiting on you 3</Toggle>
	<p data-testid="pressed">{pressed}</p>
</div>
