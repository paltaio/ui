<script lang="ts">
	import { Button, CopyButton, Message, Prose } from '#lib';
	import { iconRefresh } from '#lib/icons/index.js';
	import { Reply, Stream } from '../stream.svelte.js';

	/** Three paragraphs of forty words. */
	const length = 120;

	function written() {
		const reply = new Reply();
		while (reply.length < length) reply.chunk();
		return reply;
	}

	let reply = $state.raw(written());
	const stream = new Stream();
	let toggleButton: HTMLButtonElement | null = $state(null);

	function toggle() {
		if (stream.running) {
			stream.stop();
			return;
		}
		reply = new Reply();
		stream.start(reply, 'twentieth', () => reply.length >= length);
	}

	/** Streams the reply again. The actions leave while it streams, so focus goes to the toggle. */
	function retry() {
		toggle();
		toggleButton?.focus();
	}

	$effect(() => () => stream.stop());
</script>

<div class="demo">
	<div class="controls">
		<Button
			bind:ref={toggleButton}
			aria-pressed={stream.running ? 'true' : 'false'}
			onclick={toggle}
		>
			{stream.running ? 'Stop stream' : 'Start stream'}
		</Button>
	</div>
	<div class="thread">
		<Message.Root streaming={stream.running}>
			<Message.Header>
				<Message.Author>Assistant</Message.Author>
			</Message.Header>
			<Message.Body>
				{#if reply.paragraphs.length > 0}
					<Prose>
						{#each reply.paragraphs as text, index (index)}
							<p>{text}</p>
						{/each}
					</Prose>
				{/if}
			</Message.Body>
			{#if !stream.running}
				<Message.Actions>
					<CopyButton value={() => reply.paragraphs.join('\n\n')} />
					<Button size="sm" variant="ghost" icon={iconRefresh} aria-label="Retry" onclick={retry} />
				</Message.Actions>
			{/if}
		</Message.Root>
	</div>
</div>
