<!-- Callouts with a next step, and one with a time and no action. -->
<script lang="ts">
	import { Button, Callout } from '#lib';
</script>

<div class="stack">
	<Callout tone="danger" title="Message not sent">
		The connection closed before the server replied.
		{#snippet actions()}
			<Button size="sm">Try again</Button>
		{/snippet}
	</Callout>
	<Callout tone="info" title="This session uses an older configuration">
		Skills and servers changed after it started. Fork it to use the current set.
		{#snippet actions()}
			<Button size="sm">Fork with current</Button>
		{/snippet}
	</Callout>
	<Callout tone="warning" title="Rate limited">
		Requests resume at <time datetime="14:05">2:05 PM</time>.
	</Callout>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}
</style>
