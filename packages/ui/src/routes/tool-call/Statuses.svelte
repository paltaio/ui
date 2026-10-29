<script lang="ts">
	import { ToolCall } from '#lib';
	import { statusCalls } from './calls.js';
</script>

<div class="calls">
	{#each statusCalls as call (call.status)}
		<ToolCall.Root status={call.status} reason={call.status === 'denied' ? call.reason : undefined}>
			<ToolCall.Trigger name={call.name} duration={call.duration}>{call.summary}</ToolCall.Trigger>
			<ToolCall.Content>
				{#if call.input !== undefined}
					<ToolCall.Input code={call.input} language="json" />
				{/if}
				{#if call.output !== undefined}
					<ToolCall.Output code={call.output} error={call.status === 'failed'} wrap />
				{/if}
			</ToolCall.Content>
		</ToolCall.Root>
	{/each}
</div>
