<!--
A row standing for an app header, which holds a palette and its Trigger, and a line of status text
under it.
-->
<script module lang="ts">
	/** The status line of an example that records the last item run. */
	export const ran = (label: string) => (label ? `Ran ${label}` : 'Nothing run yet');
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	let { status, children }: { status: string; children: Snippet } = $props();
</script>

<div class="header">
	{@render children()}
</div>
<p class="status" role="status">{status}</p>

<style>
	.header {
		inline-size: 100%;
		max-inline-size: 24rem;
	}

	.status {
		flex: 1 0 100%;
		margin: 0;
		color: var(--palta-color-content-secondary);
	}
</style>
