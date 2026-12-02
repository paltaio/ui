<script lang="ts">
	import { Message, Prose, ToolCall } from '#lib';
	import { json } from './calls.js';

	const calls = [
		{
			name: 'read_file',
			summary: 'src/routes/deploy/+page.ts',
			duration: 310,
			input: json({ path: 'src/routes/deploy/+page.ts' }),
			output: "import { formatSize } from '$lib/units';"
		},
		{
			name: 'edit_file',
			summary: 'src/routes/deploy/+page.ts',
			duration: 1_240,
			input: json({
				path: 'src/routes/deploy/+page.ts',
				find: "from '$lib/units'",
				replace: "from '$lib/format'"
			}),
			output: '1 line changed'
		},
		{
			name: 'run_command',
			summary: 'bun run check',
			duration: 12_600,
			input: json({ command: 'bun run check' }),
			output: 'svelte-check found 0 errors and 0 warnings'
		}
	];
</script>

<div class="demo">
	<Message.Root>
		<Message.Header>
			<Message.Author>Assistant</Message.Author>
		</Message.Header>
		<Message.Body>
			<Prose>
				<p>The type check fails on one import. Reading the route, fixing it, and checking again.</p>
				<div class="calls">
					{#each calls as call (call.name)}
						<ToolCall.Root status="done">
							<ToolCall.Trigger name={call.name} duration={call.duration}
								>{call.summary}</ToolCall.Trigger
							>
							<ToolCall.Content>
								<ToolCall.Input code={call.input} language="json" />
								<ToolCall.Output code={call.output} wrap />
							</ToolCall.Content>
						</ToolCall.Root>
					{/each}
				</div>
				<p>The import now points at <code>$lib/format</code>, and the type check passes.</p>
			</Prose>
		</Message.Body>
	</Message.Root>
</div>
