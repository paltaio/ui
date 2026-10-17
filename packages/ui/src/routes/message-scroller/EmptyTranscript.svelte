<script lang="ts">
	import { Button, EmptyState, MessageScroller } from '#lib';
	import { iconComment } from '#lib/icons/index.js';
	import Message from './Message.svelte';
	import { Reply, Stream } from '../stream.svelte.js';
	import { note, type Message as Item } from './transcript.js';

	const paragraphWords = 24;
	let list: Item[] = $state.raw([]);
	let status = $state('');
	const streams: Stream[] = [];

	function send() {
		const reply = new Reply([], paragraphWords);
		const stream = new Stream();
		const id = list.length + 1;
		list = [
			...list,
			note(id, streams.length),
			{ id: id + 1, author: 'assistant', blocks: [], reply }
		];
		streams.push(stream);
		status = 'Assistant is replying';
		stream.start(reply, 'frame', () => {
			if (reply.length < paragraphWords * 3) return false;
			if (streams.every((other) => other === stream || !other.running)) {
				status = 'Assistant replied';
			}
			return true;
		});
	}

	$effect(() => () => {
		for (const stream of streams) stream.stop();
	});
</script>

<div class="demo">
	<MessageScroller.Root label="New transcript" {status} class="transcript short">
		<MessageScroller.Viewport>
			{#snippet start()}
				<p class="start-note">Start of the session</p>
			{/snippet}
			{#each list as item (item.id)}
				<Message message={item} />
			{:else}
				<EmptyState title="No messages yet" heading={3} icon={iconComment} class="empty">
					Send a message to start the session.
				</EmptyState>
			{/each}
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
	<div class="controls">
		<Button variant="primary" onclick={send}>Send a message</Button>
	</div>
</div>
