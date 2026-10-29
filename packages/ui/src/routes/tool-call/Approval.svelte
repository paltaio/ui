<script lang="ts">
	import { Button, Field, RadioGroup, ToolCall, type ToolCallStatus } from '#lib';
	import { json } from './calls.js';

	const input = json({ command: 'rm -rf dist' });
	/** Milliseconds an approved call runs before it is done. */
	const runMs = 1500;

	// Each reset starts a new call, so the call opens again when it starts waiting.
	let call: { id: number; status: ToolCallStatus; reason: string | null } = $state({
		id: 1,
		status: 'pending',
		reason: null
	});
	let open = $state(false);
	let last: boolean | undefined = $state();
	let mode: 'on-deny' | 'inline' = $state('on-deny');
	let timer: ReturnType<typeof setTimeout> | undefined;

	function reset() {
		clearTimeout(timer);
		call = { id: call.id + 1, status: 'pending', reason: null };
		open = false;
		last = undefined;
	}

	function approve() {
		call.status = 'running';
		timer = setTimeout(() => (call.status = 'done'), runMs);
	}

	function deny(reason: string) {
		call.status = 'denied';
		call.reason = reason;
	}

	$effect(() => () => clearTimeout(timer));
</script>

<div class="demo">
	<Field label="Reason field">
		{#snippet child({ props })}
			<RadioGroup.Root {...props} bind:value={mode} name="reason-field" orientation="horizontal">
				<RadioGroup.Item value="on-deny">On Deny</RadioGroup.Item>
				<RadioGroup.Item value="inline">Inline</RadioGroup.Item>
			</RadioGroup.Root>
		{/snippet}
	</Field>
	{#key call.id}
		<ToolCall.Root
			status={call.status}
			reason={call.reason ?? undefined}
			bind:open
			onOpenChange={(value) => (last = value)}
		>
			<ToolCall.Trigger name="run_command" duration={call.status === 'done' ? runMs : undefined}
				>rm -rf dist</ToolCall.Trigger
			>
			<ToolCall.Content>
				<ToolCall.Input code={input} language="json" />
				{#if call.status === 'done'}
					<ToolCall.Output code="removed dist/ (214 files)" />
				{/if}
			</ToolCall.Content>
			{#if call.status === 'waiting'}
				<ToolCall.Actions>
					<ToolCall.Action onclick={approve}>Approve</ToolCall.Action>
					<ToolCall.Reason {mode} onDeny={deny} />
				</ToolCall.Actions>
			{/if}
		</ToolCall.Root>
	{/key}
	<div class="controls">
		<Button size="sm" onclick={() => (call.status = 'waiting')}>Request approval</Button>
		<Button size="sm" variant="ghost" onclick={reset}>Reset</Button>
		<p class="note">Last onOpenChange: {last === undefined ? 'none' : String(last)}</p>
		<p class="note">
			Last onDeny: {call.reason === null ? 'none' : JSON.stringify(call.reason)}
		</p>
	</div>
</div>
