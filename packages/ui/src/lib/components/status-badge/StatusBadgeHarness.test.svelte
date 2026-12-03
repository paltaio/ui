<script lang="ts">
	import Button from '../button/Button.svelte';
	import StatusBadge from './StatusBadge.svelte';

	let {
		variant,
		reason,
		href,
		id,
		retry = false,
		actionLabels,
		width,
		dir,
		fields = false,
		typeset = false
	}: {
		variant?: 'soft' | 'outline' | 'ghost';
		reason?: string;
		/** Makes the state a link. */
		href?: string;
		id?: string;
		/** Puts a Retry button in the action. */
		retry?: boolean;
		/** Puts a button in the action whose label switches between these two on each press. */
		actionLabels?: [string, string];
		/** The inline size of the box around the badge. */
		width?: string;
		dir?: 'ltr' | 'rtl';
		/** Renders a Start field before the box and an End field after it. */
		fields?: boolean;
		/** Indents the box's first line by 12px and spaces its letters by 0.5px. */
		typeset?: boolean;
	} = $props();

	let second = $state(false);
</script>

{#snippet retryAction()}
	<Button variant="ghost" size="sm">Retry</Button>
{/snippet}

{#snippet labeledAction()}
	<Button variant="ghost" size="sm" onclick={() => (second = !second)}
		>{actionLabels?.[second ? 1 : 0]}</Button
	>
{/snippet}

{#if fields}
	<input aria-label="Start" />
{/if}
<div
	data-testid="box"
	{dir}
	style:inline-size={width}
	style:font-size="14px"
	style:line-height="20px"
	style:text-indent={typeset ? '12px' : undefined}
	style:letter-spacing={typeset ? '0.5px' : undefined}
>
	<StatusBadge
		state="failed"
		{variant}
		{reason}
		{href}
		{id}
		action={actionLabels ? labeledAction : retry ? retryAction : undefined}
		><span data-testid="word">Failed</span></StatusBadge
	>
</div>
{#if fields}
	<input aria-label="End" />
{/if}
