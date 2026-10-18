<script lang="ts">
	import { Button, Message, MessageScroller, Prose, ToolCall } from '#lib';
	import { json, testLog } from './calls.js';

	const log = testLog(400);
	const manifest = json({
		name: 'session-store',
		version: '2.4.0',
		type: 'module',
		main: './dist/index.js'
	});

	let notes = $state(0);
</script>

{#snippet message(id: string, author: string, paragraphs: string[])}
	<Message.Root data-message={id}>
		<Message.Header>
			<Message.Author>{author}</Message.Author>
		</Message.Header>
		<Message.Body>
			<Prose size="small">
				{#each paragraphs as text, index (index)}
					<p>{text}</p>
				{/each}
			</Prose>
		</Message.Body>
	</Message.Root>
{/snippet}

<div class="demo">
	<div class="controls">
		<Button size="sm" onclick={() => notes++}>Add a paragraph above</Button>
	</div>
	<MessageScroller.Root label="Tool transcript" class="transcript">
		<MessageScroller.Viewport>
			<div class="column">
				{@render message('m1', 'You', [
					'Run the test suite, then check the version in the package manifest.'
				])}
				{@render message('m2', 'Assistant', ['Running the tests first.'])}
				<ToolCall.Root status="done" open data-message="call-1">
					<ToolCall.Trigger name="run_command" duration={48_200}>bun test</ToolCall.Trigger>
					<ToolCall.Content>
						<ToolCall.Input code={json({ command: 'bun test' })} language="json" />
						<ToolCall.Output code={log} />
					</ToolCall.Content>
				</ToolCall.Root>
				{@render message('m3', 'Assistant', [
					'All 398 test files pass. Next, the manifest.',
					...Array.from({ length: notes }, (_, i) => `Note ${i + 1}.`)
				])}
				<ToolCall.Root status="done" data-message="call-2">
					<ToolCall.Trigger name="read_file" duration={90}>package.json</ToolCall.Trigger>
					<ToolCall.Content>
						<ToolCall.Input code={json({ path: 'package.json' })} language="json" />
						<ToolCall.Output code={manifest} lines={4} />
					</ToolCall.Content>
				</ToolCall.Root>
				<ToolCall.Root status="running" data-message="call-3">
					<ToolCall.Trigger name="run_command">bun run build</ToolCall.Trigger>
					<ToolCall.Content>
						<ToolCall.Input code={json({ command: 'bun run build' })} language="json" />
					</ToolCall.Content>
				</ToolCall.Root>
				{@render message('m4', 'Assistant', [
					'The manifest says 2.4.0, and the last tag in the repository is v2.3.1, so the version was bumped once since the last release and nothing was published in between.',
					'The changelog has an entry for 2.4.0 that lists the session store rewrite and the new expiry option. Both changes are on the main branch, and the test run above covers them.',
					'The package exports one entry point, ./dist/index.js, which the build writes from src/index.ts. The type declarations sit next to it, and the files field in the manifest includes both.',
					'The engines field is missing, so the manifest does not say which Node versions the store supports. The test run used the version pinned in the repository.'
				])}
				{@render message('m5', 'You', ['Good. Is anything left before the release?'])}
				{@render message('m6', 'Assistant', [
					'Two things. The README still shows the old expiry option in its configuration example, and the migration note for stores created before 2.0 points at a page that no longer exists.',
					'Neither blocks the release build, but both are what a reader upgrading from 2.3 sees first. I can fix the example and replace the link with the migration steps themselves.',
					'After that, tag v2.4.0 and the release workflow publishes the package.',
					'The workflow builds on the tag, runs the same test suite, and publishes only when every step passes, so a failed run leaves the registry as it is.'
				])}
			</div>
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
</div>
