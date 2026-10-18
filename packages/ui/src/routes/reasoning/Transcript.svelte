<!--
@component
A transcript where "Start" streams the assistant's thinking for about 2 s, then its answer below.
"Reset" leaves only the question.
-->
<script lang="ts">
	import { Button, Message, MessageScroller, Prose, Reasoning } from '#lib';
	import Text from './Text.svelte';
	import { answer, thought, Typing } from './text.svelte.js';

	const thinking = new Typing(thought, 2_000);
	const replying = new Typing(answer, 2_000);
	/** Counts the turns started; 0 while the assistant has not answered. */
	let run = $state(0);
	let streaming = $state(false);
	let duration: number | undefined = $state();
	let replied = $state(false);
	const status = $derived(run === 0 ? '' : replied ? 'Assistant replied' : 'Assistant is replying');

	function start() {
		replying.clear();
		const started = performance.now();
		run++;
		streaming = true;
		duration = undefined;
		replied = false;
		thinking.start(() => {
			streaming = false;
			duration = performance.now() - started;
			replying.start(() => (replied = true));
		});
	}

	function reset() {
		thinking.clear();
		replying.clear();
		run = 0;
		streaming = false;
		duration = undefined;
		replied = false;
	}

	$effect(() => () => {
		thinking.stop();
		replying.stop();
	});
</script>

<div class="demo">
	<div class="controls">
		<Button size="sm" onclick={start}>Start</Button>
		<Button size="sm" variant="ghost" onclick={reset}>Reset</Button>
	</div>
	<MessageScroller.Root label="Migration transcript" {status} class="transcript">
		<MessageScroller.Viewport>
			<div class="column">
				<Message.Root align="end" variant="bubble" label="You said" data-message="question">
					<Message.Body>
						<Prose size="small">
							<p>How do I add a region column to orders without locking it?</p>
						</Prose>
					</Message.Body>
				</Message.Root>
				{#key run}
					{#if run}
						<Message.Root streaming={!replied}>
							<Message.Header>
								<Message.Author>Assistant</Message.Author>
							</Message.Header>
							<Message.Body class="turn">
								<Reasoning.Root {streaming} {duration} data-message="thought">
									<Reasoning.Trigger />
									<Reasoning.Content>
										<Prose size="small"><Text paragraphs={thinking.visible} /></Prose>
									</Reasoning.Content>
								</Reasoning.Root>
								{#if replying.shown > 0}
									<Prose size="small" data-message="answer">
										<Text paragraphs={replying.visible} />
									</Prose>
								{/if}
							</Message.Body>
						</Message.Root>
					{/if}
				{/key}
			</div>
		</MessageScroller.Viewport>
		<MessageScroller.Jump />
	</MessageScroller.Root>
</div>
