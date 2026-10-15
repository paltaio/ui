<script lang="ts">
	import { Button, MessageScroller } from '#lib';
	import Message from './Message.svelte';
	import { messages, type Block, type Message as Item } from './transcript.js';

	const count = 30;

	const output = (step: string) =>
		[
			`$ build ${step} --target linux-arm64`,
			'resolving 214 packages',
			'compiling storage-engine (release)',
			'compiling network (release)',
			'compiling cli (release)',
			'linking storage-engine',
			'writing debug info to storage-engine.debug',
			`finished ${step} in 6m 41s`
		].join('\n');

	const listing = Array.from(
		{ length: 24 },
		(_, index) =>
			`step ${String(index + 1).padStart(2, '0')}  ${index % 3 === 0 ? 'cache hit ' : 'compiled  '}  module-${index + 1}`
	).join('\n');

	/** Blocks added to the messages that change size: a tool call before the text, the rest after. */
	const added: Record<number, Block[]> = {
		6: [{ type: 'image', label: 'Build time per day, last two weeks' }],
		8: [{ type: 'tool', summary: 'build release --target linux-arm64', output: output('release') }],
		12: [{ type: 'image', label: 'Memory use of the link step' }],
		16: [{ type: 'tool', summary: 'build test --suite storage', output: output('test') }],
		18: [{ type: 'image', label: 'Package size per release' }],
		22: [{ type: 'tool', summary: 'build package --sign', output: output('package') }],
		24: [{ type: 'image', label: 'Test time per suite' }],
		28: [{ type: 'lines', code: listing }]
	};

	const list: Item[] = messages(1, count).map((item) => {
		const blocks = added[item.id] ?? [];
		const tools = blocks.filter((block) => block.type === 'tool');
		const rest = blocks.filter((block) => block.type !== 'tool');
		return { ...item, blocks: [...tools, ...item.blocks, ...rest] };
	});

	let imagesLoaded = $state(false);
	const extra: Record<number, number[]> = $state({});

	function grow(id: number) {
		extra[id] ??= [];
		extra[id].push(300);
	}

	function shrink(id: number) {
		extra[id]?.pop();
	}
</script>

<div class="demo">
	<div class="controls">
		<Button onclick={() => (imagesLoaded = true)}>Load images</Button>
		<Button onclick={() => grow(5)}>Grow message 5</Button>
		<Button onclick={() => grow(count)}>Grow last message</Button>
		<Button onclick={() => shrink(count)}>Shrink last message</Button>
	</div>
	<MessageScroller.Root label="Resizing transcript" class="transcript tall">
		<MessageScroller.Viewport>
			{#snippet start()}
				<p class="start-note">Start of the session</p>
			{/snippet}
			{#each list as item (item.id)}
				<Message message={item} {imagesLoaded} extra={extra[item.id]} />
			{/each}
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
</div>
