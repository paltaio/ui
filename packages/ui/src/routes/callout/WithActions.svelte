<!-- Callouts with one or two next steps, and one with a time and no action. -->
<script lang="ts">
	import { Button, Callout } from '#lib';
</script>

<div class="stack">
	<Callout tone="danger" title="Message not sent">
		build-01 closed the connection before the turn started.
		{#snippet actions()}
			<Button size="sm">Send again</Button>
		{/snippet}
	</Callout>
	<Callout tone="danger" title="build-01 is offline">
		The hub lost its connection at <time datetime="14:02">14:02</time>. Sessions on it are paused.
		{#snippet actions()}
			<Button size="sm">Reconnect</Button>
		{/snippet}
	</Callout>
	<Callout tone="warning" title="api-gateway needs your approval">
		test-runner wants to run <code>git push --force origin main</code>.
		{#snippet actions()}
			<Button size="sm">Review</Button>
		{/snippet}
	</Callout>
	<Callout tone="warning" title="Weekly quota 92% used">
		It resets Monday at 09:00. Sessions pause when it runs out.
		{#snippet actions()}
			<Button size="sm">View usage</Button>
		{/snippet}
	</Callout>
	<Callout tone="info" title="build-03 asks to join the hub">
		It has no kit yet. Pair it to run sessions on it.
		{#snippet actions()}
			<Button size="sm">Decline</Button>
			<Button size="sm" variant="primary">Pair</Button>
		{/snippet}
	</Callout>
	<Callout tone="info" title="This session uses an older kit">
		Skills and MCP servers changed after it started.
		{#snippet actions()}
			<Button size="sm">Fork onto current kit</Button>
		{/snippet}
	</Callout>
	<Callout tone="warning" title="Rate limited">
		Requests to the engine resume at <time datetime="14:05">2:05 PM</time>.
	</Callout>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}
</style>
