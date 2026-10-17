<script lang="ts">
	import { MessageScroller, Textarea } from '#lib';
	import Message from './Message.svelte';
	import StreamToggle from './StreamToggle.svelte';
	import { Reply, Stream } from '../stream.svelte.js';
	import { messages, replying, type Message as Item } from './transcript.js';

	const reply = new Reply();
	const stream = new Stream();
	const list: Item[] = [...messages(1, 39), replying(40, reply)];
	let draft = $state('');
	const rows = $derived(Math.min(Math.max(draft.split('\n').length, 1), 6));

	$effect(() => () => stream.stop());
</script>

<div class="demo">
	<div class="controls">
		<StreamToggle {stream} {reply} speed="tenth" />
	</div>
	<div class="phone">
		<MessageScroller.Root
			label="Narrow transcript"
			status={stream.status}
			align="end"
			class="transcript fill"
		>
			<MessageScroller.Viewport>
				{#snippet start()}
					<p class="start-note">Start of the session</p>
				{/snippet}
				{#each list as item (item.id)}
					<Message message={item} />
				{/each}
			</MessageScroller.Viewport>
			<MessageScroller.Jump />
		</MessageScroller.Root>
		<div class="composer">
			<Textarea aria-label="Message" placeholder="Message" {rows} bind:value={draft} />
		</div>
	</div>
</div>
