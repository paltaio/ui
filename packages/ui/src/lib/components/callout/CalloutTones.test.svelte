<!--
Every tone, with and without a title, on the canvas and on a card. With `action` each callout has
a soft Review button.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import Callout from './Callout.svelte';

	let { theme, action = false }: { theme?: string; action?: boolean } = $props();

	const tones = ['neutral', 'info', 'success', 'warning', 'danger'] as const;
	const surfaces = ['canvas', 'card'] as const;
</script>

{#snippet review()}
	<Button size="sm" variant="soft">Review</Button>
{/snippet}

<div data-theme={theme}>
	{#each surfaces as surface (surface)}
		<div style:background-color={`var(--palta-color-surface-${surface})`}>
			{#each tones as tone (tone)}
				<Callout {tone} title="Rate limited" actions={action ? review : undefined}>
					Requests resume at 2:05 PM.
				</Callout>
				<Callout {tone} actions={action ? review : undefined}>Requests resume at 2:05 PM.</Callout>
			{/each}
		</div>
	{/each}
</div>
