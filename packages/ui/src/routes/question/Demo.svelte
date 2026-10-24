<!--
@component
A Question that sends its answers. Each send takes 600 ms; with `failFirst` the first one fails.
"Ask again" puts it back to pending with nothing filled in. The last payload sent and the current
value show under it. With `otherDevice`, a button after it settles it as answered elsewhere.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button, Question } from '#lib';
	import type { QuestionAnswers, QuestionItem, QuestionOption, QuestionStatus } from '#lib';

	interface Props {
		questions: QuestionItem[];
		source?: string;
		failFirst?: boolean;
		otherDevice?: boolean;
		header?: Snippet;
		preview?: Snippet<[option: QuestionOption, question: QuestionItem]>;
	}

	let {
		questions,
		source,
		failFirst = false,
		otherDevice = false,
		header,
		preview
	}: Props = $props();

	const sendMs = 600;

	let status: QuestionStatus = $state('pending');
	let value: QuestionAnswers = $state({});
	let answers: QuestionAnswers | undefined = $state();
	let statusLabel: string | undefined = $state();
	let submitting = $state(false);
	let error: string | undefined = $state();
	let sent: QuestionAnswers | undefined = $state();
	let failed = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	function send(payload: QuestionAnswers) {
		sent = payload;
		submitting = true;
		error = undefined;
		timer = setTimeout(() => {
			submitting = false;
			if (failFirst && !failed) {
				failed = true;
				error = 'Could not send the answer. Try again.';
				return;
			}
			answers = payload;
			status = 'answered';
		}, sendMs);
	}

	function reset() {
		clearTimeout(timer);
		status = 'pending';
		value = {};
		answers = undefined;
		statusLabel = undefined;
		submitting = false;
		error = undefined;
		sent = undefined;
		failed = false;
	}

	function answerElsewhere() {
		clearTimeout(timer);
		submitting = false;
		answers = undefined;
		statusLabel = 'Answered on another device';
		status = 'answered';
	}

	$effect(() => () => clearTimeout(timer));
</script>

<div class="demo">
	<div class="controls">
		<Button size="sm" variant="ghost" onclick={reset}>Ask again</Button>
	</div>
	<Question
		{questions}
		{status}
		bind:value
		{answers}
		{source}
		{statusLabel}
		{submitting}
		{error}
		{header}
		{preview}
		onSubmit={send}
	/>
	{#if otherDevice}
		<div class="controls">
			<Button size="sm" variant="ghost" onclick={answerElsewhere} disabled={status !== 'pending'}>
				Answer on another device
			</Button>
		</div>
	{/if}
	<div class="readout">
		{#if sent}
			<p>Sent: {JSON.stringify(sent)}</p>
		{/if}
		<p>Value: {JSON.stringify(value)}</p>
	</div>
</div>
