<!--
@component
An agent turn in a transcript. "Run turn" streams the assistant's thinking, then asks to read a
file and waits. Approve runs the call for 1.5 s; Deny asks for an optional reason, and confirming
denies the call with it. Either way a model switch note and the answer follow. "Reset" leaves only
the question. With "Ask a question first", the turn asks which log to read before the call, and
"From a child agent" puts that question in the name of a child agent. "Motion" animates the parts
as they arrive and the question as it settles.
-->
<script lang="ts">
	import {
		Button,
		Checkbox,
		Field,
		Marker,
		Message,
		MessageScroller,
		Prose,
		Question,
		Reasoning,
		ToolCall
	} from '#lib';
	import type {
		ChoiceAnswer,
		QuestionAnswers,
		QuestionItem,
		QuestionStatus,
		ToolCallStatus
	} from '#lib';
	import { iconRefresh } from '#lib/icons/index.js';
	import Text from '../reasoning/Text.svelte';
	import { Typing, words } from '../reasoning/text.svelte.js';
	import { json } from '../tool-call/calls.js';

	const logs: QuestionItem[] = [
		{
			id: 'log',
			prompt: 'Which log should I read first?',
			kind: 'single',
			options: [{ label: 'logs/link.log' }, { label: 'logs/compile.log' }],
			other: true
		}
	];
	const child = 'log-reader';
	const output = [
		'[412/418] Linking bin/server',
		'ld.lld: error: out of memory allocating 4294967296 bytes',
		'ld.lld: note: 4187593113 bytes of debug info in 1284 objects'
	].join('\n');
	const runMs = 1_500;

	const thought = [
		'The arm64 build stops at the link step, and the error says the linker ran out of memory.',
		'The release settings keep full debug info inside the binary, and the arm64 runner has four gigabytes of memory.',
		'The link log shows how far the linker got, so I will read it before I answer.'
	].map(words);
	const rest = [
		'Writing the debug info to its own file keeps the linker under three gigabytes, and the release archive stays the same size.',
		'The link step passes once the debug info goes to its own file.'
	];
	const approved = new Typing(
		[
			'The link log shows the linker stopping at 3.9 gigabytes of debug info for the server binary.',
			...rest
		].map(words),
		1_800
	);
	const denied = new Typing(
		[
			'I did not read the link log, so this answer rests on the build settings alone. Full debug info inside the binary is the usual reason a link runs out of memory on a four-gigabyte runner.',
			...rest
		].map(words),
		1_800
	);
	const thinking = new Typing(thought, 1_800);

	type Phase = 'idle' | 'thinking' | 'ask' | 'call' | 'answer' | 'replied';

	let motion = $state(false);
	let ask = $state(false);
	let fromChild = $state(false);

	/** Counts the turns started, so each run mounts a new turn. */
	let turn = $state(0);
	let phase: Phase = $state('idle');
	const call: { status: ToolCallStatus | null; reason: string | null } = $state({
		status: null,
		reason: null
	});
	let duration: number | undefined = $state();
	let path = $state('logs/link.log');
	let question: QuestionStatus | undefined = $state();
	let answers: QuestionAnswers | undefined = $state();
	/** The child agent asking, fixed for the turn when it asks. */
	let source: string | undefined = $state();
	let timer: ReturnType<typeof setTimeout> | undefined;

	const answer = $derived(call.status === 'denied' ? denied : approved);
	const status = $derived(
		{
			idle: '',
			thinking: 'Assistant is replying',
			ask: `${source ?? 'Assistant'} asked a question`,
			call: call.status === 'waiting' ? 'read_file needs approval' : 'Assistant is replying',
			answer: 'Assistant is replying',
			replied: 'Assistant replied'
		}[phase]
	);

	function start() {
		reset();
		const started = performance.now();
		turn++;
		phase = 'thinking';
		thinking.start(() => {
			duration = performance.now() - started;
			if (ask) {
				source = fromChild ? child : undefined;
				question = 'pending';
				phase = 'ask';
				return;
			}
			call.status = 'waiting';
			phase = 'call';
		});
	}

	function choose(sent: QuestionAnswers) {
		const picked = sent.log as ChoiceAnswer;
		path = picked.selected?.[0] ?? picked.other ?? path;
		answers = sent;
		question = 'answered';
		call.status = 'waiting';
		phase = 'call';
	}

	function reply() {
		phase = 'answer';
		answer.start(() => (phase = 'replied'));
	}

	function approve() {
		call.status = 'running';
		timer = setTimeout(() => {
			call.status = 'done';
			reply();
		}, runMs);
	}

	function deny(text: string) {
		call.status = 'denied';
		call.reason = text;
		reply();
	}

	function reset() {
		clearTimeout(timer);
		thinking.clear();
		approved.clear();
		denied.clear();
		phase = 'idle';
		call.status = null;
		call.reason = null;
		duration = undefined;
		path = 'logs/link.log';
		question = undefined;
		answers = undefined;
		source = undefined;
	}

	$effect(() => () => {
		clearTimeout(timer);
		thinking.stop();
		approved.stop();
		denied.stop();
	});
</script>

<div class="demo">
	<div class="controls">
		<Field label="Motion">
			{#snippet child({ props })}
				<Checkbox {...props} bind:checked={motion} />
			{/snippet}
		</Field>
		<Field label="Ask a question first">
			{#snippet child({ props })}
				<Checkbox {...props} bind:checked={ask} />
			{/snippet}
		</Field>
		<Field label="From a child agent">
			{#snippet child({ props })}
				<Checkbox {...props} bind:checked={fromChild} />
			{/snippet}
		</Field>
		<Button size="sm" onclick={start}>Run turn</Button>
		<Button size="sm" variant="ghost" onclick={reset}>Reset</Button>
	</div>
	<MessageScroller.Root label="Agent transcript" {status} {motion} class="transcript">
		<MessageScroller.Viewport>
			<div class="column">
				<Message.Root align="end" variant="bubble" label="You said" data-message="question">
					<Message.Body>
						<Prose size="small">
							<p>Why does the arm64 build fail at the link step?</p>
						</Prose>
					</Message.Body>
				</Message.Root>
				{#key turn}
					{#if phase !== 'idle'}
						<Message.Root
							streaming={phase !== 'replied' && phase !== 'ask' && call.status !== 'waiting'}
						>
							<Message.Header>
								<Message.Author>Assistant</Message.Author>
							</Message.Header>
							<Message.Body class="turn">
								<Reasoning.Root streaming={phase === 'thinking'} {duration} data-message="thought">
									<Reasoning.Trigger />
									<Reasoning.Content>
										<Prose size="small"><Text paragraphs={thinking.visible} /></Prose>
									</Reasoning.Content>
								</Reasoning.Root>
								{#if question}
									<Question
										questions={logs}
										status={question}
										{answers}
										{source}
										onSubmit={choose}
										data-message="ask"
									/>
								{/if}
								{#if call.status}
									<ToolCall.Root
										status={call.status}
										reason={call.reason ?? undefined}
										data-message="call"
									>
										<ToolCall.Trigger
											name="read_file"
											duration={call.status === 'done' ? runMs : undefined}>{path}</ToolCall.Trigger
										>
										<ToolCall.Content>
											<ToolCall.Input code={json({ path })} language="json" />
											{#if call.status === 'done'}
												<ToolCall.Output code={output} wrap />
											{/if}
										</ToolCall.Content>
										{#if call.status === 'waiting'}
											<ToolCall.Actions>
												<ToolCall.Action onclick={approve}>Approve</ToolCall.Action>
												<ToolCall.Reason onDeny={deny} />
											</ToolCall.Actions>
										{/if}
									</ToolCall.Root>
								{/if}
								{#if phase === 'answer' || phase === 'replied'}
									<Marker icon={iconRefresh} data-message="model">
										Switched to the larger model
									</Marker>
								{/if}
								{#if answer.shown > 0}
									<Prose size="small" data-message="answer">
										<Text paragraphs={answer.visible} />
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
