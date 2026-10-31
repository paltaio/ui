<!-- Callouts among the controls they sit beside in a session view. -->
<script lang="ts">
	import { Button, Callout, Message, Select, ToggleGroup, ToolCall } from '#lib';

	const engines = [
		{ value: 'runner', label: 'runner' },
		{ value: 'builder', label: 'builder' }
	];
	let shown = $state(['messages', 'errors']);
</script>

<div class="stack">
	<div class="row">
		<ToggleGroup.Root bind:value={shown} size="sm" aria-label="Show">
			<ToggleGroup.Item value="messages">Messages</ToggleGroup.Item>
			<ToggleGroup.Item value="tools">Tool calls</ToggleGroup.Item>
			<ToggleGroup.Item value="errors">Errors</ToggleGroup.Item>
		</ToggleGroup.Root>
		<div class="select">
			<Select.Root value="builder" items={engines}>
				<Select.Trigger size="sm" aria-label="Engine" />
			</Select.Root>
		</div>
		<Button size="sm">Fork</Button>
		<Button size="sm" variant="primary">Send</Button>
	</div>
	<Message.Root align="end" variant="bubble" label="You said">
		<Message.Body>Run the deploy check on build-01.</Message.Body>
	</Message.Root>
	<ToolCall.Root status="waiting">
		<ToolCall.Trigger name="run_command">git push --force origin main</ToolCall.Trigger>
		<ToolCall.Content />
	</ToolCall.Root>
	<Callout tone="warning" title="api-gateway needs your approval">
		test-runner wants to run <code>git push --force origin main</code>.
		{#snippet actions()}
			<Button size="sm">Review</Button>
		{/snippet}
	</Callout>
	<Callout tone="danger" title="Message not sent">
		build-01 closed the connection before the turn started.
		{#snippet actions()}
			<Button size="sm">Send again</Button>
		{/snippet}
	</Callout>
	<Callout tone="info" title="This session uses an older kit">
		Skills and MCP servers changed after it started.
		{#snippet actions()}
			<Button size="sm">Fork onto current kit</Button>
		{/snippet}
	</Callout>
	<Callout title="Session archived">It is read-only. Restore it to send messages.</Callout>
</div>

<style>
	.stack {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.select {
		inline-size: 8rem;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-2);
	}
</style>
