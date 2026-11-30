<!--
@component
A form in an agent transcript that asks one or more questions: single choice, multiple choice or
free text, with an optional Other field and notes. Once `status` leaves `pending`, a record of the
answers replaces the form. Renders a `<div role="group">` named by its title and status.
-->
<script module lang="ts">
	import type { Messages } from '../../config/messages.js';
	import {
		iconStatusDisabled,
		iconStatusNeutral,
		iconStatusSuccess,
		iconStatusWarning
	} from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import type {
		ChoiceAnswer,
		QuestionAnswers,
		QuestionItem,
		QuestionOption,
		QuestionStatus,
		TextAnswer
	} from './types.js';

	const statuses: Record<QuestionStatus, { icon: IconData; message: keyof Messages }> = {
		pending: { icon: iconStatusWarning, message: 'questionPending' },
		answered: { icon: iconStatusSuccess, message: 'questionAnswered' },
		expired: { icon: iconStatusNeutral, message: 'questionExpired' },
		canceled: { icon: iconStatusDisabled, message: 'questionCanceled' }
	};

	type Answer = ChoiceAnswer | TextAnswer | undefined;

	const valueOf = (option: QuestionOption) => option.value ?? option.label;
	const asChoice = (answer: Answer) => answer as ChoiceAnswer | undefined;
	const asText = (answer: Answer) => answer as TextAnswer | undefined;

	/** A choice answer with only the keys that carry something, or `undefined` when none does. */
	function choice(selected: string[], other: string | undefined, notes: string | undefined) {
		const answer: ChoiceAnswer = {};
		if (selected.length > 0) answer.selected = selected;
		if (other !== undefined) answer.other = other;
		if (notes) answer.notes = notes;
		return Object.keys(answer).length > 0 ? answer : undefined;
	}

	/** Whether an error asks for the text of an Other checked with an empty field. */
	const emptyOther = (message: keyof Messages | undefined) =>
		message === 'questionTypeOther' || message === 'questionTypeOrUncheckOther';

	/** The message key of what the question still needs, or `undefined` when it can be sent. */
	function check(question: QuestionItem, answer: Answer): keyof Messages | undefined {
		if (question.kind === 'text') {
			return question.optional || asText(answer)?.text.trim() ? undefined : 'questionType';
		}
		const { selected, other, notes } = asChoice(answer) ?? {};
		if (other !== undefined && !other.trim()) {
			return question.kind === 'single' ? 'questionTypeOther' : 'questionTypeOrUncheckOther';
		}
		if ((selected?.length ?? 0) > 0 || other !== undefined) return;
		// Notes alone are not an answer the agent accepts, so they ask for a pick even when optional.
		if (question.optional && !notes?.trim()) return;
		if (question.other) return 'questionPickOrType';
		return question.kind === 'single' ? 'questionPick' : 'questionPickSome';
	}

	/** The answers as sent: text trimmed, and empty text, selections and questions left out. */
	function clean(questions: QuestionItem[], value: QuestionAnswers): QuestionAnswers {
		const out: QuestionAnswers = {};
		for (const question of questions) {
			const answer = value[question.id];
			if (!answer) continue;
			if (question.kind === 'text') {
				const text = asText(answer)?.text.trim();
				if (text) out[question.id] = { text };
				continue;
			}
			const { selected = [], other, notes } = asChoice(answer) ?? {};
			const result = choice(selected, other?.trim() || undefined, notes?.trim() || undefined);
			if (result?.selected || result?.other !== undefined) out[question.id] = result;
		}
		return out;
	}
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { MediaQuery } from 'svelte/reactivity';
	import { getConfig } from '../../config/context.js';
	import { setFrame } from '../../frame/frame.svelte.js';
	import { iconStatusDanger } from '../../icons/index.js';
	import { isComposing } from '../../keys/composition.js';
	import { hotkeyKeys } from '../../keys/hotkeys.svelte.js';
	import { Arrival, getTranscript } from '../../motion/enter.svelte.js';
	import Badge from '../badge/Badge.svelte';
	import Button from '../button/Button.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import CollapsiblePanel from '../collapsible/CollapsiblePanel.svelte';
	import CodeBlock from '../code-block/CodeBlock.svelte';
	import Field from '../field/Field.svelte';
	import Icon from '../icon/Icon.svelte';
	import Kbd from '../kbd/Kbd.svelte';
	import * as RadioGroup from '../radio-group/index.js';
	import Textarea from '../textarea/Textarea.svelte';
	import { questionHotkeys } from './hotkeys.js';
	import QuestionShortcuts from './QuestionShortcuts.svelte';
	import './question.css';
	import '../../motion/enter.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
		/** The questions, at least one, shown in this order. */
		questions: QuestionItem[];
		status: QuestionStatus;
		/** Bindable. The form's answers, in the shape `onSubmit` sends. */
		value?: QuestionAnswers;
		/** Called when the reader changes an answer. */
		onValueChange?: (value: QuestionAnswers) => void;
		/** Called with the cleaned answers when a send passes validation. */
		onSubmit?: (answers: QuestionAnswers) => void;
		/** The send is in flight: the send button shows a spinner and further sends are ignored. */
		submitting?: boolean;
		/** A send failure, shown beside the send button. */
		error?: string;
		/** The answers the record shows once `status` is `answered`. */
		answers?: QuestionAnswers;
		/** Who asks, when it is not the author of the turn. */
		source?: string;
		/** Replaces the status text from the `Config` messages. */
		statusLabel?: string;
		/** Extra content in the header, between the title and the status text. */
		header?: Snippet;
		/** Buttons before the send button, while pending. */
		actions?: Snippet;
		/**
		 * Digits 1 to 9 pick the option with that number while focus is in the Question, and its
		 * rows show the numbers while a radio or checkbox has keyboard focus. Their ids are in
		 * `questionHotkeys`.
		 */
		shortcuts?: boolean;
		/**
		 * Digits pick in the Question's only choice question with focus outside it too, outside text
		 * fields and other modal dialogs. Set it on one Question at a time. A page-wide character key
		 * needs a user setting that turns it off (`Config` `hotkeys.characterKeys`), and warns in
		 * development without one.
		 */
		active?: boolean;
		/** Renders an option's `preview`. Defaults to a `CodeBlock`. */
		preview?: Snippet<[option: QuestionOption, question: QuestionItem]>;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		questions,
		status,
		value = $bindable({}),
		onValueChange,
		onSubmit,
		submitting = false,
		error,
		answers,
		source,
		statusLabel,
		header,
		actions,
		preview,
		shortcuts = true,
		active = false,
		class: className,
		ref = $bindable(null),
		onanimationend,
		...rest
	}: Props = $props();

	const config = getConfig();
	setFrame(() => 'box');
	const uid = $props.id();
	const ids = {
		title: `${uid}-title`,
		status: `${uid}-status`,
		error: `${uid}-error`,
		other: `${uid}-other`
	};
	const coarse = new MediaQuery('(pointer: coarse)', false);

	/** Text typed in each Other field, kept while Other is unchecked. */
	let drafts: Record<string, string> = $state({});
	/** The validation message key of each question that failed the last send, until answered. */
	let errors: Partial<Record<string, keyof Messages>> = $state({});
	let sendButton: HTMLButtonElement | null = $state(null);
	let form: HTMLFormElement | null = $state(null);
	let body: HTMLDivElement | null = $state(null);

	const transcript = getTranscript();
	const arrival = new Arrival(true);
	/** Whether the last change of `status` animates the fold, read from the transcript at the change. */
	let folding = $state(false);

	const title = $derived(
		source
			? config.messages.questionFrom.replace('{source}', () => source)
			: config.messages.question
	);
	const statusText = $derived(statusLabel ?? config.messages[statuses[status].message]);
	const list = $derived(new Intl.ListFormat(config.locale, { type: 'unit' }));
	const enterKeyHint = $derived(coarse.current ? 'enter' : 'send');

	const answerOf = (question: QuestionItem): Answer => value?.[question.id];
	const otherText = (question: QuestionItem) =>
		asChoice(answerOf(question))?.other ?? drafts[question.id] ?? '';

	/** Replaces one question's answer, keeping the questions' order, and updates the errors shown. */
	function update(question: QuestionItem, answer: Answer) {
		const next: QuestionAnswers = {};
		for (const { id } of questions) {
			const kept = id === question.id ? answer : value?.[id];
			if (kept) next[id] = kept;
		}
		value = next;
		for (const failed of questions) {
			if (failed.id in errors) errors[failed.id] = check(failed, next[failed.id]);
		}
		errors = Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
		onValueChange?.(next);
	}

	function pick(question: QuestionItem, picked: string) {
		const { other, notes } = asChoice(answerOf(question)) ?? {};
		if (picked === ids.other) {
			update(question, choice([], otherText(question), notes));
			return;
		}
		if (other !== undefined) drafts[question.id] = other;
		update(question, choice([picked], undefined, notes));
	}

	function toggle(question: QuestionItem, toggled: string, checked: boolean) {
		const { selected = [], other, notes } = asChoice(answerOf(question)) ?? {};
		const next = (question.options ?? [])
			.map(valueOf)
			.filter((v) => (v === toggled ? checked : selected.includes(v)));
		update(question, choice(next, other, notes));
	}

	function toggleOther(question: QuestionItem, checked: boolean) {
		const { selected = [], other, notes } = asChoice(answerOf(question)) ?? {};
		if (!checked && other !== undefined) drafts[question.id] = other;
		update(question, choice(selected, checked ? otherText(question) : undefined, notes));
	}

	function typeOther(question: QuestionItem, text: string) {
		drafts[question.id] = text;
		const { selected = [], other, notes } = asChoice(answerOf(question)) ?? {};
		if (!text && other === undefined) return;
		const kept = question.kind === 'single' ? [] : selected;
		update(question, choice(kept, text, notes));
	}

	/** The keys in force for each digit, for the rows' `aria-keyshortcuts` and hints. */
	const digits = questionHotkeys.map((definition) => hotkeyKeys(() => definition, config));
	const digitShortcut = (row: number) => (shortcuts ? digits[row]?.keyshortcuts : undefined);

	/**
	 * Digit `n` picks row `n` of the question the keydown comes from, or of the only choice
	 * question: its option, or Other after the options. Nothing sends.
	 */
	function digit(n: number, event: KeyboardEvent): boolean {
		if (!form) return false;
		const items = [...form.querySelectorAll(':scope > [data-slot="question-item"]')];
		const path = event.composedPath();
		let index = items.findIndex((item) => path.includes(item));
		if (index < 0) {
			const choices = questions.flatMap(({ kind }, i) => (kind === 'text' ? [] : [i]));
			if (choices.length !== 1) return false;
			index = choices[0];
		}
		const question = questions[index];
		const item = items[index];
		if (!question || !item || question.kind === 'text') return false;
		const options = question.options ?? [];
		const row = n - 1;
		if (row === options.length && question.other) {
			if (question.kind === 'single') pick(question, ids.other);
			else if (asChoice(answerOf(question))?.other === undefined) toggleOther(question, true);
			item.querySelector<HTMLElement>('.palta-question-other')?.focus();
			return true;
		}
		const option = options[row];
		if (!option || option.disabled) return false;
		const picked = valueOf(option);
		if (question.kind === 'single') pick(question, picked);
		else toggle(question, picked, !asChoice(answerOf(question))?.selected?.includes(picked));
		const controls = item.querySelectorAll<HTMLElement>(
			'.palta-question-choices > .palta-question-choice > .palta-question-option > input'
		);
		controls[row]?.focus();
		return true;
	}

	function typeNotes(question: QuestionItem, text: string) {
		const { selected = [], other } = asChoice(answerOf(question)) ?? {};
		update(question, choice(selected, other, text));
	}

	function typeText(question: QuestionItem, text: string) {
		update(question, text ? { text } : undefined);
	}

	/** The control of a question's form part that a failed send moves focus to. */
	function invalidControl(item: Element, question: QuestionItem, message: keyof Messages) {
		if (emptyOther(message)) return item.querySelector('.palta-question-other');
		if (question.kind === 'text') return item.querySelector('.palta-question-text');
		if (question.kind === 'multiple') {
			return item.querySelector('input[type="checkbox"]:not(:disabled)');
		}
		return (
			item.querySelector('input[type="radio"]:checked') ??
			item.querySelector('input[type="radio"]:not(:disabled)')
		);
	}

	function onsubmit(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
		event.preventDefault();
		if (submitting) return;
		const found: Partial<Record<string, keyof Messages>> = {};
		for (const question of questions) {
			const message = check(question, answerOf(question));
			if (message) found[question.id] = message;
		}
		errors = found;
		const index = questions.findIndex(({ id }) => found[id]);
		const first = questions[index];
		const message = first && found[first.id];
		if (message) {
			const items = event.currentTarget.querySelectorAll(':scope > [data-slot="question-item"]');
			const control = invalidControl(items[index], first, message);
			if (control instanceof HTMLElement) control.focus();
			return;
		}
		onSubmit?.(clean(questions, value ?? {}));
	}

	/**
	 * Enter on a radio or a checkbox sends. In a text field Enter sends under a fine pointer and
	 * adds a line under a coarse one; Shift+Enter adds a line and Ctrl or Cmd+Enter sends.
	 */
	function enterSends(form: HTMLFormElement) {
		return on(form, 'keydown', (event) => {
			if (event.key !== 'Enter' || event.defaultPrevented || event.altKey) return;
			if (isComposing(event)) return;
			const target = event.target;
			const choiceControl =
				target instanceof HTMLInputElement &&
				(target.type === 'radio' || target.type === 'checkbox');
			if (target instanceof HTMLTextAreaElement) {
				const mod = event.ctrlKey || event.metaKey;
				if (event.shiftKey || (!mod && coarse.current)) return;
			} else if (!choiceControl) {
				return;
			}
			event.preventDefault();
			if (submitting || event.repeat) return;
			form.requestSubmit(sendButton);
		});
	}

	// A question that settles keeps the typed Other text and the errors on its form while the form
	// folds; a question asked again starts from `value` alone. With focus in the form, the Root
	// takes focus before the form turns inert, so focus does not fall to the page and the Root's
	// name reads the outcome.
	let previous = untrack(() => status);
	$effect.pre(() => {
		const now = status;
		if (now === previous) return;
		const was = previous;
		previous = now;
		folding = untrack(() => transcript?.motion ?? false);
		if (now === 'pending') {
			drafts = {};
			errors = {};
		} else if (was === 'pending' && ref?.contains(ref.ownerDocument.activeElement)) {
			ref.focus({ preventScroll: true });
		}
	});

	/** The record's text for one question, or `undefined` for "No answer". */
	function recorded(question: QuestionItem): string | undefined {
		const answer = answers?.[question.id];
		if (!answer) return status === 'answered' && !answers ? '' : undefined;
		if (question.kind === 'text') return asText(answer)?.text ?? '';
		const { selected = [], other, notes } = asChoice(answer) ?? {};
		const options = question.options ?? [];
		const known = options.filter((option) => selected.includes(valueOf(option)));
		const unknown = selected.filter((v) => !options.some((option) => valueOf(option) === v));
		const labels = [...known.map((option) => option.label), ...unknown];
		const lines = [];
		if (labels.length > 0) lines.push(list.format(labels));
		if (other) lines.push(config.messages.questionOtherValue.replace('{text}', () => other));
		if (notes) lines.push(config.messages.questionNotesAnswer.replace('{text}', () => notes));
		return lines.join('\n');
	}
</script>

{#snippet hint(row: number)}
	{#if shortcuts && digits[row]?.keys}
		<span class="palta-question-option-key" data-slot="question-option-key" aria-hidden="true">
			<Kbd hotkey={questionHotkeys[row]} />
		</span>
	{/if}
{/snippet}

{#snippet option(
	question: QuestionItem,
	item: QuestionOption,
	key: string,
	control: Snippet<[string, string]>,
	row: number
)}
	<div class="palta-question-choice">
		<label class="palta-question-option" data-slot="question-option">
			{@render control(
				`${key}-label`,
				[item.recommended && `${key}-recommended`, item.description && `${key}-description`]
					.filter(Boolean)
					.join(' ')
			)}
			<span class="palta-question-option-text">
				<span class="palta-question-option-head">
					<span
						id="{key}-label"
						class="palta-question-option-label"
						data-slot="question-option-label">{item.label}</span
					>
					{#if item.recommended}
						<Badge id="{key}-recommended" tone="neutral" variant="outline"
							>{config.messages.questionRecommended}</Badge
						>
					{/if}
				</span>
				{#if item.description}
					<span
						id="{key}-description"
						class="palta-question-option-description"
						data-slot="question-option-description">{item.description}</span
					>
				{/if}
			</span>
			{@render hint(row)}
		</label>
		{#if item.preview !== undefined}
			<div class="palta-question-preview" data-slot="question-preview">
				{#if preview}
					{@render preview(item, question)}
				{:else}
					<CodeBlock code={item.preview} />
				{/if}
			</div>
		{/if}
	</div>
{/snippet}

{#snippet otherRow(control: Snippet<[string, string]>, key: string, row: number)}
	<div class="palta-question-choice">
		<label class="palta-question-option" data-slot="question-option">
			{@render control(`${key}-other-label`, '')}
			<span class="palta-question-option-text">
				<span
					id="{key}-other-label"
					class="palta-question-option-label"
					data-slot="question-option-label">{config.messages.questionOther}</span
				>
			</span>
			{@render hint(row)}
		</label>
	</div>
{/snippet}

<div
	bind:this={ref}
	{...rest}
	role="group"
	tabindex="-1"
	aria-labelledby="{ids.title} {ids.status}"
	class={['palta-question', className]}
	data-slot="question"
	data-status={status}
	data-submitting={submitting ? '' : undefined}
	data-shortcuts={shortcuts && active && status === 'pending' ? 'active' : undefined}
	data-entering={arrival.entering ? (arrival.fade ? '' : 'unfold') : undefined}
	onanimationend={arrival.entering
		? (event) => {
				arrival.end(event, body);
				onanimationend?.(event);
			}
		: onanimationend}
>
	{#if shortcuts}
		<QuestionShortcuts element={ref} {active} pending={status === 'pending'} onDigit={digit} />
	{/if}
	<div class="palta-question-header" data-slot="question-header">
		<span
			class="palta-question-icon"
			data-slot="question-icon"
			data-status={status}
			aria-hidden="true"
		>
			<Icon icon={statuses[status].icon} />
		</span>
		<!-- The spaces between the parts keep their words apart in the accessible name. -->
		<span id={ids.title} class="palta-question-title" data-slot="question-title">{title}</span>
		{@render header?.()}
		<span id={ids.status} class="palta-question-status" data-slot="question-status"
			>{statusText}</span
		>
	</div>

	<div bind:this={body} class="palta-question-body" data-slot="question-body">
		<div class="palta-question-body-inner">
			<CollapsiblePanel
				open={status === 'pending'}
				hiddenUntilFound={false}
				fade
				duration={folding ? undefined : 0}
			>
				<form
					bind:this={form}
					class="palta-question-form"
					data-slot="question-form"
					inert={status !== 'pending'}
					novalidate
					{onsubmit}
					{@attach enterSends}
				>
					{#each questions as question, index (question.id)}
						{const answer = $derived(answerOf(question))}
						{const message = $derived(errors[question.id])}
						{const invalid = $derived(message ? 'true' : undefined)}
						{const key = $derived(`${uid}-${index}`)}
						<div class="palta-question-item" data-slot="question-item" data-kind={question.kind}>
							<Field
								label={question.prompt}
								optional={question.optional}
								error={message && config.messages[message]}
							>
								{#snippet child({ props })}
									{#if question.kind === 'single'}
										{const checked = $derived(
											asChoice(answer)?.other !== undefined
												? ids.other
												: asChoice(answer)?.selected?.[0]
										)}
										<RadioGroup.Root
											{...props}
											class="palta-question-choices"
											value={checked}
											onValueChange={(picked) => pick(question, picked)}
										>
											{#each question.options ?? [] as item, n (valueOf(item))}
												{#snippet radio(labelledBy: string, describedBy: string)}
													<RadioGroup.Item
														value={valueOf(item)}
														disabled={item.disabled}
														aria-labelledby={labelledBy}
														aria-describedby={describedBy || undefined}
														aria-keyshortcuts={digitShortcut(n)}
													/>
												{/snippet}
												{@render option(question, item, `${key}-${n}`, radio, n)}
											{/each}
											{#if question.other}
												{#snippet radio(labelledBy: string)}
													<RadioGroup.Item
														value={ids.other}
														aria-labelledby={labelledBy}
														aria-keyshortcuts={digitShortcut(question.options?.length ?? 0)}
													/>
												{/snippet}
												{@render otherRow(radio, key, question.options?.length ?? 0)}
											{/if}
										</RadioGroup.Root>
									{:else if question.kind === 'multiple'}
										{const { selected = [], other } = $derived(asChoice(answer) ?? {})}
										<div
											id={props.id}
											role="group"
											aria-labelledby={props['aria-labelledby']}
											aria-describedby={props['aria-describedby']}
											class="palta-question-choices"
										>
											{#each question.options ?? [] as item, n (valueOf(item))}
												{#snippet box(labelledBy: string, describedBy: string)}
													<Checkbox
														checked={selected.includes(valueOf(item))}
														onCheckedChange={(on) => toggle(question, valueOf(item), on)}
														disabled={item.disabled}
														aria-labelledby={labelledBy}
														aria-describedby={describedBy || undefined}
														aria-invalid={invalid}
														aria-keyshortcuts={digitShortcut(n)}
													/>
												{/snippet}
												{@render option(question, item, `${key}-${n}`, box, n)}
											{/each}
											{#if question.other}
												{#snippet box(labelledBy: string)}
													<Checkbox
														checked={other !== undefined}
														onCheckedChange={(on) => toggleOther(question, on)}
														aria-labelledby={labelledBy}
														aria-invalid={invalid}
														aria-keyshortcuts={digitShortcut(question.options?.length ?? 0)}
													/>
												{/snippet}
												{@render otherRow(box, key, question.options?.length ?? 0)}
											{/if}
										</div>
									{:else}
										<Textarea
											{...props}
											class="palta-question-text"
											rows={3}
											value={asText(answer)?.text ?? ''}
											enterkeyhint={enterKeyHint}
											oninput={(event) => typeText(question, event.currentTarget.value)}
										/>
									{/if}
									{#if question.kind !== 'text' && question.other}
										<Textarea
											class="palta-question-other"
											rows={1}
											maxRows={6}
											aria-label={config.messages.questionOtherAnswer}
											aria-describedby={[
												props['aria-labelledby'],
												emptyOther(message) && props['aria-describedby']
											]
												.filter(Boolean)
												.join(' ')}
											aria-invalid={emptyOther(message) ? 'true' : undefined}
											value={otherText(question)}
											enterkeyhint={enterKeyHint}
											oninput={(event) => typeOther(question, event.currentTarget.value)}
										/>
									{/if}
								{/snippet}
							</Field>
							{#if question.kind !== 'text' && question.notes}
								<div class="palta-question-notes">
									<label class="palta-question-notes-label" for="{key}-notes">
										{config.messages.questionNotes}
										<span class="palta-question-optional">{config.messages.optional}</span>
									</label>
									<Textarea
										id="{key}-notes"
										rows={1}
										maxRows={6}
										value={asChoice(answer)?.notes ?? ''}
										enterkeyhint={enterKeyHint}
										oninput={(event) => typeNotes(question, event.currentTarget.value)}
									/>
								</div>
							{/if}
						</div>
					{/each}
					<div class="palta-question-footer" data-slot="question-footer">
						<p
							id={ids.error}
							class="palta-question-error"
							data-slot="question-error"
							aria-live="polite"
						>
							{#if error}
								<Icon icon={iconStatusDanger} />
								{error}
							{/if}
						</p>
						{@render actions?.()}
						<Button
							bind:ref={sendButton}
							type="submit"
							variant="primary"
							size="sm"
							loading={submitting}
							class="palta-question-submit"
							data-slot="question-submit"
							aria-describedby={error ? ids.error : undefined}
						>
							{questions.length > 1
								? config.messages.questionSendAll
								: config.messages.questionSend}
						</Button>
					</div>
				</form>
			</CollapsiblePanel>
			<CollapsiblePanel
				open={status !== 'pending'}
				hiddenUntilFound={false}
				fade
				duration={folding ? undefined : 0}
			>
				<dl class="palta-question-record" data-slot="question-record">
					{#each questions as question (question.id)}
						{const text = $derived(recorded(question))}
						<div class="palta-question-entry">
							<dt>{question.prompt}</dt>
							{#if text === undefined}
								<dd data-empty="">{config.messages.questionNoAnswer}</dd>
							{:else}
								<dd>{text}</dd>
							{/if}
						</div>
					{/each}
				</dl>
			</CollapsiblePanel>
		</div>
	</div>
</div>
