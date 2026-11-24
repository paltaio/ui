<script lang="ts">
	import Button from '../button/Button.svelte';
	import StatusBadge from './StatusBadge.svelte';

	let {
		variant,
		reason,
		id,
		retry = false,
		width,
		dir
	}: {
		variant?: 'soft' | 'outline' | 'ghost';
		reason?: string;
		id?: string;
		/** Puts a Retry button in the action. */
		retry?: boolean;
		/** The inline size of the box around the badge. */
		width?: string;
		dir?: 'ltr' | 'rtl';
	} = $props();
</script>

{#snippet retryAction()}
	<Button variant="ghost" size="sm">Retry</Button>
{/snippet}

<div
	data-testid="box"
	{dir}
	style:inline-size={width}
	style:font-size="14px"
	style:line-height="20px"
>
	<StatusBadge state="failed" {variant} {reason} {id} action={retry ? retryAction : undefined}
		><span data-testid="word">Failed</span></StatusBadge
	>
</div>
