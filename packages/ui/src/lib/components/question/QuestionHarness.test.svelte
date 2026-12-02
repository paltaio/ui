<!--
One Question between a field and a button, with its bound `value` printed as JSON below. The
harness holds `value` in its own state, so a rerender that leaves it out keeps the reader's
answers; a `value` passed in replaces them.
`customPreview` renders option previews through a snippet of the harness; `extras` fills the
header and actions snippets. `locale` and `hotkeys` go to a `Config` around the Question. With
`onAppKey`, the header binds `mod+j` in the app's own scope. `width` sets the width of the frame
around the Question, 480px by default.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import Config from '../../config/Config.svelte';
	import type { ConfigProps } from '../../config/context.js';
	import Region from '../../keys/Region.test.svelte';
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
		locale,
		shortcuts,
		active,
		hotkeys,
		onAppKey,
		width = 480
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
		shortcuts?: boolean;
		active?: boolean;
		hotkeys?: ConfigProps['hotkeys'];
		onAppKey?: (name: string) => void;
		width?: number;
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
	{#if onAppKey}
		<Region onFire={onAppKey} bindings={[{ name: 'header', shortcut: 'mod+j' }]} />
	{/if}
{/snippet}

{#snippet actions()}
	<button type="button">Skip</button>
{/snippet}

<input aria-label="Start" />

<Config {locale} {hotkeys}>
	<div
		style:inline-size={`${width}px`}
		style="padding: 16px; background-color: var(--palta-color-surface-base)"
	>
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
			{shortcuts}
			{active}
			preview={customPreview ? preview : undefined}
			header={extras || onAppKey ? header : undefined}
			actions={extras ? actions : undefined}
			data-testid="root"
			data-message="ask"
		/>
	</div>
</Config>

<button type="button">Outside</button>

<p data-testid="value">{JSON.stringify(value ?? {})}</p>
