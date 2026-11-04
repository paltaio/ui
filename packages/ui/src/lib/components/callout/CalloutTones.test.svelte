<!--
A Start field, then every tone in `variant`, with and without a title, on the canvas and on a card.
With `action` each callout has a Review button in `actionVariant`, soft by default, and a soft
Reference button stands outside every callout.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import type { ButtonVariant } from '../button/context.js';
	import Callout from './Callout.svelte';
	import type { CalloutVariant } from './types.js';

	let {
		theme,
		variant,
		action = false,
		actionVariant = 'soft'
	}: {
		theme?: string;
		variant?: CalloutVariant;
		action?: boolean;
		actionVariant?: ButtonVariant;
	} = $props();

	const tones = ['neutral', 'info', 'success', 'warning', 'danger'] as const;
	const surfaces = ['canvas', 'card'] as const;
</script>

{#snippet review()}
	<Button size="sm" variant={actionVariant}>Review</Button>
{/snippet}

<input aria-label="Start" />

<div data-theme={theme}>
	{#each surfaces as surface (surface)}
		<div style:background-color={`var(--palta-color-surface-${surface})`}>
			{#each tones as tone (tone)}
				<Callout {tone} {variant} title="Rate limited" actions={action ? review : undefined}>
					Requests resume at 2:05 PM.
				</Callout>
				<Callout {tone} {variant} actions={action ? review : undefined}>
					Requests resume at 2:05 PM.
				</Callout>
			{/each}
		</div>
	{/each}
	{#if action}
		<Button size="sm" variant="soft">Reference</Button>
	{/if}
</div>
