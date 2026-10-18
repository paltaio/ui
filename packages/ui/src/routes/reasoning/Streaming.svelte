<!--
@component
A thought that streams for about 2 s after "Start", with the duration the page measured. "Reset"
removes it. `auto` is passed to the block.
-->
<script lang="ts">
	import { Button, Prose, Reasoning } from '#lib';
	import Text from './Text.svelte';
	import { thought, Typing } from './text.svelte.js';

	let { auto = true }: { auto?: boolean } = $props();

	const typing = new Typing(thought, 2_000);
	/** Counts the streams started; 0 while no block is mounted. */
	let run = $state(0);
	let streaming = $state(false);
	let duration: number | undefined = $state();
	let last: boolean | undefined = $state();

	function start() {
		const started = performance.now();
		run++;
		streaming = true;
		duration = undefined;
		last = undefined;
		typing.start(() => {
			streaming = false;
			duration = performance.now() - started;
		});
	}

	function reset() {
		typing.clear();
		run = 0;
		streaming = false;
		duration = undefined;
		last = undefined;
	}

	$effect(() => () => typing.stop());
</script>

<div class="demo">
	<div class="controls">
		<Button size="sm" onclick={start}>Start</Button>
		<Button size="sm" variant="ghost" onclick={reset}>Reset</Button>
		<p class="note">Last onOpenChange: {last === undefined ? 'none' : String(last)}</p>
	</div>
	{#key run}
		{#if run}
			<Reasoning.Root {streaming} {duration} {auto} onOpenChange={(value) => (last = value)}>
				<Reasoning.Trigger />
				<Reasoning.Content>
					<Prose size="small"><Text paragraphs={typing.visible} /></Prose>
				</Reasoning.Content>
			</Reasoning.Root>
		{/if}
	{/key}
</div>
