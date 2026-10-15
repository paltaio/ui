<script lang="ts">
	import { Button, Checkbox, Field, MessageScroller } from '#lib';
	import { iconHistory } from '#lib/icons/index.js';
	import Message from './Message.svelte';
	import { messages, type Message as Item } from './transcript.js';

	const total = 2000;
	const page = 100;

	// The newest message is a long reply, taller than the viewport.
	const all: Item[] = messages(1, total).map((item, index, list) =>
		index < list.length - 1
			? item
			: {
					...item,
					blocks: [
						...item.blocks,
						...Array.from({ length: 6 }, (_, n) => ({
							type: 'text' as const,
							text: `Step ${n + 1} of the release check: the build passes on all three runners, the archive matches the signed checksum, and the version stamp in the binary matches the tag on the commit, so the next step can start.`
						}))
					]
				}
	);
	let scroller: ReturnType<typeof MessageScroller.Root> | undefined = $state();
	let first = $state(total - page + 1);
	const list = $derived(all.slice(first - 1));
	let delay = $state('0');
	let failNext = $state(false);
	const load = $state({ loading: false, failed: false });
	let timer: ReturnType<typeof setTimeout> | undefined;

	function finish() {
		load.loading = false;
		if (failNext) {
			failNext = false;
			load.failed = true;
			// Announced again when a retry fails the same way.
			scroller?.announce("Couldn't load older messages");
			return;
		}
		load.failed = false;
		const count = Math.min(page, first - 1);
		first -= count;
		scroller?.announce(`${count} older messages loaded`);
	}

	function loadOlder() {
		if (load.loading || first === 1) return;
		const ms = Number(delay);
		if (ms === 0) return finish();
		load.loading = true;
		timer = setTimeout(finish, ms);
	}

	$effect(() => () => clearTimeout(timer));
</script>

<div class="demo">
	<div class="controls">
		<Field label="Load delay">
			{#snippet child({ props })}
				<span class="palta-select">
					<select {...props} bind:value={delay}>
						<option value="0">None</option>
						<option value="600">600 ms</option>
					</select>
				</span>
			{/snippet}
		</Field>
		<Field label="Fail next load">
			{#snippet child({ props })}
				<Checkbox {...props} bind:checked={failNext} />
			{/snippet}
		</Field>
	</div>
	<MessageScroller.Root
		label="Long transcript"
		bind:this={scroller}
		onReachStart={loadOlder}
		class="transcript"
	>
		<MessageScroller.Viewport>
			{#snippet start()}
				<div class="start">
					{#if first === 1}
						<p class="start-note">Start of the session</p>
					{:else}
						{#if load.failed}
							<p class="start-note">Couldn't load older messages</p>
						{/if}
						<Button
							size="sm"
							variant="ghost"
							icon={iconHistory}
							loading={load.loading}
							onclick={loadOlder}
						>
							{load.loading
								? 'Loading older messages'
								: load.failed
									? 'Try again'
									: 'Load older messages'}
						</Button>
					{/if}
				</div>
			{/snippet}
			<div class="column">
				{#each list as item (item.id)}
					<Message message={item} />
				{/each}
			</div>
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
</div>

<style>
	.column {
		inline-size: 100%;
		max-inline-size: 40rem;
		margin-inline: auto;
	}
</style>
