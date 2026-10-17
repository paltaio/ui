<script lang="ts">
	import { Button, Field, MessageScroller } from '#lib';
	import JumpSelect from './JumpSelect.svelte';
	import Message from './Message.svelte';
	import StreamToggle from './StreamToggle.svelte';
	import { Reply, Stream, type Speed } from '../stream.svelte.js';
	import { messages, note, replying, type Message as Item } from './transcript.js';

	const reply = new Reply();
	const stream = new Stream();
	let list: Item[] = $state.raw([...messages(1, 39), replying(40, reply)]);
	let speed: Speed = $state('tenth');
	let behavior: 'instant' | 'smooth' = $state('instant');
	let atEnd = $state(true);
	let unseen = $state(0);
	let added = 0;

	const jumpLabel = $derived(
		unseen === 0 ? undefined : unseen === 1 ? '1 new message' : `${unseen} new messages`
	);

	function add() {
		list = [...list, note(list.length + 1, added++)];
		if (!atEnd) unseen++;
	}

	$effect(() => () => stream.stop());
</script>

<div class="demo">
	<div class="controls">
		<StreamToggle {stream} {reply} {speed} />
		<Field label="Speed">
			{#snippet child({ props })}
				<span class="palta-select">
					<select
						{...props}
						bind:value={speed}
						onchange={() => {
							if (stream.running) stream.start(reply, speed);
						}}
					>
						<option value="frame">One chunk per frame</option>
						<option value="twentieth">Twenty chunks per second</option>
						<option value="tenth">Ten chunks per second</option>
					</select>
				</span>
			{/snippet}
		</Field>
		<JumpSelect bind:value={behavior} />
		<Button onclick={add}>Add message</Button>
		<p class="note">{atEnd ? 'Following' : 'Reading earlier messages'}</p>
	</div>
	<MessageScroller.Root
		label="Streaming transcript"
		status={stream.status}
		bind:atEnd
		onAtEndChange={(value) => {
			if (value) unseen = 0;
		}}
		class="transcript"
	>
		<MessageScroller.Viewport>
			{#snippet start()}
				<p class="start-note">Start of the session</p>
			{/snippet}
			{#each list as item (item.id)}
				<Message message={item} copy={item.id === 1} />
			{/each}
		</MessageScroller.Viewport>
		<MessageScroller.Jump label={jumpLabel} {behavior} />
	</MessageScroller.Root>
</div>
