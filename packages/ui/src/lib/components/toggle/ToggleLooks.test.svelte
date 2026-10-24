<script lang="ts">
	import Toggle from './Toggle.svelte';

	let { theme }: { theme?: string } = $props();
</script>

<input aria-label="Start" />

<div
	data-theme={theme}
	style="display: flex; gap: 16px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Toggle variant="soft">Soft</Toggle>
	<Toggle variant="soft" pressed>Soft on</Toggle>
	<Toggle variant="ghost">Ghost</Toggle>
	<Toggle variant="ghost" pressed>Ghost on</Toggle>
	<Toggle variant="soft" pressed disabled>Disabled on</Toggle>
	<Toggle variant="ghost" disabled>Disabled</Toggle>
</div>
