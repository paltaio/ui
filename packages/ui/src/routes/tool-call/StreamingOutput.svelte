<script lang="ts">
	import { Button, ToolCall, type ToolCallStatus } from '#lib';
	import { json } from './calls.js';

	const total = 40;
	const step = 100;

	let lines: string[] = $state([]);
	let status: ToolCallStatus = $state('running');
	let timer: ReturnType<typeof setInterval> | undefined;

	function stop() {
		clearInterval(timer);
		timer = undefined;
	}

	function start() {
		reset();
		timer = setInterval(() => {
			lines.push(
				`[${String(lines.length + 1).padStart(2, '0')}/${total}] bundled chunk-${lines.length + 1}.js`
			);
			if (lines.length === total) {
				stop();
				status = 'done';
			}
		}, step);
	}

	function reset() {
		stop();
		lines = [];
		status = 'running';
	}

	$effect(() => stop);
</script>

<div class="demo">
	<ToolCall.Root {status} open>
		<ToolCall.Trigger name="run_command" duration={status === 'done' ? total * step : undefined}
			>bun run build</ToolCall.Trigger
		>
		<ToolCall.Content>
			<ToolCall.Input code={json({ command: 'bun run build' })} language="json" />
			{#if lines.length > 0}
				<ToolCall.Output code={lines.join('\n')} />
			{/if}
		</ToolCall.Content>
	</ToolCall.Root>
	<div class="controls">
		<Button size="sm" onclick={start}>Start</Button>
		<Button size="sm" variant="ghost" onclick={reset}>Reset</Button>
		<p class="note">{lines.length} of {total} lines</p>
	</div>
</div>
