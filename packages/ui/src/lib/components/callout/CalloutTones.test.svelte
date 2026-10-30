<!-- Every tone, with and without a title, on the canvas and on a card. -->
<script lang="ts">
	import Callout from './Callout.svelte';

	let { theme }: { theme?: string } = $props();

	const tones = ['neutral', 'info', 'success', 'warning', 'danger'] as const;
	const surfaces = ['canvas', 'card'] as const;
</script>

<div data-theme={theme}>
	{#each surfaces as surface (surface)}
		<div style:background-color={`var(--palta-color-surface-${surface})`}>
			{#each tones as tone (tone)}
				<Callout {tone} title="Rate limited">Requests resume at 2:05 PM.</Callout>
				<Callout {tone}>Requests resume at 2:05 PM.</Callout>
			{/each}
		</div>
	{/each}
</div>
