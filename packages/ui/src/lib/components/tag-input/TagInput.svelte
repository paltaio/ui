<!--
@component
A text field that collects a list of short words, each shown as a chip with a remove button
before the field, in one box with the look of an `Input`. A comma, Enter, or leaving the field
adds the typed text. `class` goes to the box; other attributes go to the `<input>`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import { isComposing } from '../../keys/composition.js';
	import ChipList from '../chips/ChipList.svelte';
	import { Chips, isRemoveButton } from '../chips/chips.svelte.js';
	import '../input/input.css';
	import './tag-input.css';

	interface Props extends Omit<
		HTMLInputAttributes,
		| 'type'
		| 'value'
		| 'size'
		| 'readonly'
		| 'children'
		| 'class'
		| 'name'
		| 'form'
		| 'list'
		| 'dir'
		| 'autocomplete'
		| 'spellcheck'
		| 'autocapitalize'
		| 'autocorrect'
		| 'placeholder'
		| 'required'
		| 'aria-required'
		| 'disabled'
	> {
		/** Bindable. The words, in the order they were added. */
		value?: string[];
		/** Called with a new array after each change the user makes. */
		onValueChange?: (value: string[]) => void;
		/**
		 * Maps each typed part to the word that is stored; an empty result drops the part. Defaults
		 * to trimming it.
		 */
		// eslint-disable-next-line svelte/require-event-prefix -- maps a word, not an event callback
		normalize?: (text: string) => string;
		/** Defaults to `md`. The heights of the `Button` sizes. */
		size?: 'sm' | 'md';
		/** Shown while there are no words. */
		placeholder?: string;
		/** Set on the `<input>` as `aria-required`. */
		required?: boolean;
		disabled?: boolean;
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		value = $bindable([]),
		onValueChange,
		normalize = (text) => text.trim(),
		size = 'md',
		placeholder,
		required = false,
		disabled = false,
		'aria-describedby': describedBy,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const id = $props.id();
	const wordsId = `${id}-words`;
	let box: HTMLDivElement | null = $state(null);

	/** Each word once, the first kept. Svelte throws on the duplicate keys of the chips. */
	const words = $derived([...new Set(value)]);
	const listFormat = $derived(new Intl.ListFormat(config.locale, { type: 'conjunction' }));

	if (DEV) {
		$effect(() => {
			if (words.length < value.length)
				console.warn('TagInput: value holds a word more than once; each word shows once');
		});
	}

	/** The last message, in a new text node each time, so the same message twice is read again. */
	const status = $state({ text: '', count: 0 });

	function commit(next: string[], message: string) {
		value = next;
		onValueChange?.(next);
		status.text = message;
		status.count += 1;
	}

	/** Splits `text` on commas and appends each new word it holds, in order. */
	function add(text: string) {
		const next = [...words];
		const added: string[] = [];
		for (const part of text.split(',')) {
			const word = normalize(part);
			if (!word || next.includes(word)) continue;
			next.push(word);
			added.push(word);
		}
		if (added.length === 0) return;
		commit(
			next,
			config.messages.tagsAdded.replace('{tags}', () => listFormat.format(added))
		);
	}

	function remove(word: string) {
		commit(
			words.filter((other) => other !== word),
			config.messages.tagRemoved.replace('{tag}', () => word)
		);
	}

	const chipItems = $derived(words.map((word) => ({ key: word, label: word })));
	const chips = new Chips({
		items: () => chipItems,
		dir: () => config.dir,
		box: () => box,
		field: () => ref,
		remove
	});

	function field(input: HTMLInputElement) {
		/** While an input method composes, the text is left alone until the composition ends. */
		let composing = false;

		/**
		 * Adds the text before the last comma and keeps the text after it. Text that showed in the
		 * field, typed or composed, fades out where it showed when nothing is left after it.
		 */
		function split(shown: boolean) {
			const text = input.value;
			const at = text.lastIndexOf(',');
			if (at < 0) return;
			const rest = text.slice(at + 1);
			if (shown && rest === '') chips.handover(text.slice(0, at));
			input.value = rest;
			add(text.slice(0, at));
		}

		function flush() {
			const text = input.value;
			chips.handover(text);
			input.value = '';
			add(text);
		}

		const off = [
			on(input, 'compositionstart', () => {
				composing = true;
			}),
			on(input, 'compositionend', () => {
				composing = false;
				split(true);
			}),
			on(input, 'input', (event) => {
				if (!composing) split(event instanceof InputEvent && event.inputType === 'insertText');
			}),
			// A field that is still the active element lost focus to another window or tab, or to
			// the browser itself, and keeps its text.
			on(input, 'blur', () => {
				if (input.ownerDocument.activeElement === input) return;
				// A microtask: Chromium also fires blur on a focused field while it removes it, when
				// it is still in the document. The text is added only if the field is still there
				// at the end of the script.
				queueMicrotask(() => {
					if (input.isConnected && input.value) flush();
				});
			}),
			on(input, 'keydown', (event) => {
				if (composing || isComposing(event)) return;
				if (event.key === 'Enter') {
					if (!input.value) {
						// A held Enter that added the word stops at the empty field, as Backspace does.
						if (event.repeat) event.preventDefault();
						return;
					}
					// Ctrl or Meta with Enter is left to the page, which then reads the word in `value`.
					if (!event.ctrlKey && !event.metaKey) event.preventDefault();
					flush();
					return;
				}
				if (!input.value) chips.fieldKeydown(event);
			})
		];
		return () => {
			for (const stop of off) stop();
		};
	}

	/**
	 * A press on the box outside the field keeps focus where it is. Outside the remove buttons it
	 * also puts the caret in the field, as a press on the text would.
	 */
	function focusOnPress(node: HTMLElement) {
		return on(node, 'mousedown', (event) => {
			if (event.target === ref) return;
			event.preventDefault();
			if (isRemoveButton(event.target)) return;
			ref?.focus();
		});
	}
</script>

<div
	bind:this={box}
	{@attach focusOnPress}
	class={['palta-input', 'palta-chip-field', 'palta-tag-input', className]}
	data-slot="tag-input"
	data-size={size}
	data-disabled={disabled ? '' : undefined}
>
	<!-- Before the chips in the page, so a dialog that opens focuses the field; the chips show first. -->
	<input
		bind:this={ref}
		{@attach field}
		{...rest}
		type="text"
		class="palta-input-control palta-tag-input-control"
		data-slot="tag-input-control"
		autocomplete="off"
		spellcheck="false"
		autocapitalize="off"
		autocorrect="off"
		placeholder={words.length > 0 ? undefined : placeholder}
		{disabled}
		aria-required={required ? 'true' : undefined}
		aria-describedby={chips.describedBy(wordsId, describedBy)}
	/>
	<ChipList
		{chips}
		{disabled}
		slots={{
			list: 'tag-input-list',
			chip: 'tag-input-tag',
			text: 'tag-input-text',
			remove: 'tag-input-remove'
		}}
		labels={{ id: wordsId, slot: 'tag-input-words' }}
	/>
	<span class="palta-tag-input-status" data-slot="tag-input-status" role="status"
		>{#key status.count}{status.text}{/key}</span
	>
</div>
