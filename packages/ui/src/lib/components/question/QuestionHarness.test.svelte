<!--
One Question between a field and a button, with its bound `value` printed as JSON below. The
harness holds `value` in its own state, so a rerender that leaves it out keeps the reader's
answers; a `value` passed in replaces them.
`customPreview` renders option previews through a snippet of the harness; `extras` fills the
header and actions snippets. `locale` goes to a `Config` around the Question.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import Config from '../../config/Config.svelte';
	import Question from './Question.svelte';
	import type { QuestionAnswers, QuestionItem, QuestionOption, QuestionStatus } from './types.js';

	let {
		questions,
		status = 'pending',
		value: given,
		onValueChange,
		onSubmit,
		submitting = false,
		error,
		answers,
		source,
		statusLabel,
		customPreview = false,
		extras = false,
		locale
	}: {
		questions: QuestionItem[];
		status?: QuestionStatus;
		value?: QuestionAnswers;
		onValueChange?: (value: QuestionAnswers) => void;
		onSubmit?: (answers: QuestionAnswers) => void;
		submitting?: boolean;
		error?: string;
		answers?: QuestionAnswers;
		source?: string;
		statusLabel?: string;
		customPreview?: boolean;
		extras?: boolean;
		locale?: string;
	} = $props();

	let value: QuestionAnswers = $state(untrack(() => given ?? {}));
	$effect.pre(() => {
		if (given !== undefined) value = given;
	});
</script>

{#snippet preview(option: QuestionOption, question: QuestionItem)}
	<p data-testid="custom-preview">{question.id}: {option.preview}</p>
{/snippet}

{#snippet header()}
	<a href="#child" data-testid="header-link">Open child</a>
{/snippet}

{#snippet actions()}
	<button type="button">Skip</button>
{/snippet}

<input aria-label="Start" />

<Config {locale}>
	<div style="inline-size: 480px; padding: 16px; background-color: var(--palta-color-surface-base)">
		<Question
			{questions}
			{status}
			bind:value
			{onValueChange}
			{onSubmit}
			{submitting}
			{error}
			{answers}
			{source}
			{statusLabel}
			preview={customPreview ? preview : undefined}
			header={extras ? header : undefined}
			actions={extras ? actions : undefined}
			data-testid="root"
			data-message="ask"
		/>
	</div>
</Config>

<button type="button">Outside</button>

<p data-testid="value">{JSON.stringify(value ?? {})}</p>
