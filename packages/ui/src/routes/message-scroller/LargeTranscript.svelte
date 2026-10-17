<script lang="ts">
	import { MessageScroller } from '#lib';
	import JumpSelect from './JumpSelect.svelte';
	import Message from './Message.svelte';
	import StreamToggle from './StreamToggle.svelte';
	import { Reply, Stream } from '../stream.svelte.js';
	import { messages, replying, type Message as Item } from './transcript.js';

	const count = 2000;
	const reply = new Reply();
	const stream = new Stream();
	const list: Item[] = [...messages(1, count - 1), replying(count, reply)];
	let behavior: 'instant' | 'smooth' = $state('instant');

	$effect(() => () => stream.stop());
</script>

<div class="demo">
	<div class="controls">
		<StreamToggle {stream} {reply} speed="frame" />
		<JumpSelect bind:value={behavior} />
	</div>
	<MessageScroller.Root label="Large transcript" status={stream.status} class="transcript">
		<MessageScroller.Viewport>
			{#snippet start()}
				<p class="start-note">Start of the session</p>
			{/snippet}
			{#each list as item (item.id)}
				<Message message={item} />
			{/each}
		</MessageScroller.Viewport>
		<MessageScroller.Jump {behavior} />
	</MessageScroller.Root>
</div>
