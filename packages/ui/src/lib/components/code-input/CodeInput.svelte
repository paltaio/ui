<!--
@component
A field for a short code, such as a verification or pairing code: one transparent `<input>` over a
slot per character. It takes the code typed or pasted in any common format and shows it in upper
case, in groups. `class` goes to the box; other attributes go to the `<input>`.
-->
<script lang="ts">
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { edit, format, normalize, type CodeSelection } from './code.js';
	import type { CodeInputCharset } from './types.js';
	import './code-input.css';

	interface Props extends Omit<
		HTMLInputAttributes,
		| 'type'
		| 'value'
		| 'name'
		| 'class'
		| 'children'
		| 'dir'
		| 'size'
		| 'placeholder'
		| 'maxlength'
		| 'minlength'
		| 'pattern'
		| 'inputmode'
		| 'autocapitalize'
		| 'autocorrect'
		| 'spellcheck'
	> {
		/** Bindable. The code in upper case, without separators. */
		value?: string;
		/** Called with the code after each edit by the user that changes it. */
		onValueChange?: (value: string) => void;
		/** The number of characters in the code. */
		length: number;
		/** Characters per group. The groups are drawn apart. */
		group?: number;
		/** Defaults to `digits`. */
		charset?: CodeInputCharset;
		/** The name of a hidden `<input>` that carries the code in a form. */
		name?: string;
		/**
		 * Characters drawn one per empty slot, such as `000000`, read as a code is: separators and
		 * characters outside the charset are dropped. The `<input>` gets it as its `placeholder`.
		 */
		placeholder?: string;
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		value = $bindable(''),
		onValueChange,
		length,
		group = 0,
		charset = 'digits',
		name,
		placeholder,
		autocomplete = 'one-time-code',
		form,
		disabled,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const code = $derived(normalize(value, charset).slice(0, length));
	const text = $derived(format(code, group));
	/** The code an input method is composing, shown until the composition ends. */
	let draft: string | null = $state(null);
	const shown = $derived(draft ?? code);
	const hint = $derived(normalize(placeholder ?? '', charset).slice(0, length));
	/** The selection of the `<input>`, counted in code characters. */
	let selection = $state.raw({ start: 0, end: 0 });
	const start = $derived(Math.min(selection.start, shown.length));
	const end = $derived(Math.min(selection.end, shown.length));
	/** The slot the next character goes into, while the selection is a caret. */
	const active = $derived(start === end ? Math.min(start, length - 1) : -1);
	/**
	 * Where the caret is drawn in the active slot: before its character or placeholder character,
	 * after the last character, or alone.
	 */
	const caret = $derived(
		start === length ? 'end' : shown[start] || hint[start] ? 'start' : 'center'
	);

	/**
	 * Rewrites the text after each edit by the user. The selection before the edit comes from
	 * `beforeinput`; an edit without one, such as some autofill, is compared with the shown text.
	 * A composition is left alone until it ends. WebKit sends one more `input` after
	 * `compositionend`, which finds the text already rewritten and changes nothing.
	 */
	function editing(input: HTMLInputElement) {
		let before: CodeSelection | null = null;
		let inputType: string | null = null;
		let composing = false;
		/** The moving end of the selection after the last change. */
		let last: number | null = null;
		/** The pointer went down on the field since the last key or blur. */
		let pointing = false;
		/**
		 * Focus from anything but the pointer, such as Tab, the label, or `focus()`, puts the caret
		 * after the last character and keeps it there, wherever the browser puts it, until the first
		 * key or press.
		 */
		let fresh = false;

		const snapshot = (): CodeSelection => ({
			text: input.value,
			start: input.selectionStart ?? input.value.length,
			end: input.selectionEnd ?? input.value.length
		});

		/**
		 * Copies the selection into the slots. `selectionchange` on the field needs Chrome 127 and
		 * Safari 18; keys, the pointer, and focus cover older browsers once the action ends.
		 *
		 * The positions before and after a separator are in the same slot, so the moving end of the
		 * selection never rests before one: it moves on after it, or back one more character when it
		 * came one step from after it, as with the left arrow key. Each arrow key press, with or
		 * without Shift, then moves the caret or the end of the selection by one slot.
		 */
		function track() {
			const tail = input.value.length;
			if (fresh && (input.selectionStart !== tail || input.selectionEnd !== tail))
				input.setSelectionRange(tail, tail);
			const now = snapshot();
			const backward = input.selectionDirection === 'backward';
			let head = backward ? now.start : now.end;
			if (!composing && now.text[head] === ' ' && input.ownerDocument.activeElement === input) {
				const collapsed = now.start === now.end;
				const anchor = backward ? now.end : now.start;
				head += !pointing && last === head + 1 ? -1 : 1;
				const other = collapsed ? head : anchor;
				now.start = Math.min(other, head);
				now.end = Math.max(other, head);
				input.setSelectionRange(now.start, now.end, head < other ? 'backward' : 'forward');
			}
			last = head;
			const count = (index: number) => normalize(now.text.slice(0, index), charset).length;
			selection = { start: count(now.start), end: count(now.end) };
		}

		const rewrite = () =>
			edit(
				before ?? { text, start: text.length, end: text.length },
				input.value,
				input.selectionStart ?? input.value.length,
				{ length, group, charset, inputType }
			);

		function apply() {
			const result = rewrite();
			before = null;
			inputType = null;
			if (input.value !== result.text) input.value = result.text;
			if (input.ownerDocument.activeElement === input)
				input.setSelectionRange(result.start, result.end);
			if (result.value !== code) {
				value = result.value;
				onValueChange?.(result.value);
			}
			track();
		}

		const off = [
			on(input, 'beforeinput', (event) => {
				if (composing || event.isComposing) return;
				before = snapshot();
				inputType = event.inputType;
			}),
			on(input, 'compositionstart', () => {
				composing = true;
				before = snapshot();
				inputType = 'insertCompositionText';
			}),
			on(input, 'compositionend', () => {
				composing = false;
				draft = null;
				apply();
			}),
			on(input, 'input', () => {
				if (!composing) apply();
				else {
					draft = rewrite().value;
					track();
				}
			}),
			on(input, 'focus', () => {
				fresh = !pointing;
				track();
			}),
			on(input, 'blur', () => {
				pointing = false;
				fresh = false;
			}),
			on(input, 'pointerdown', () => {
				pointing = true;
				fresh = false;
			}),
			on(input, 'keydown', () => {
				pointing = false;
				fresh = false;
			}),
			...(['selectionchange', 'select', 'keyup', 'pointerup'] as const).map((type) =>
				on(input, type, track)
			)
		];
		return () => off.forEach((remove) => remove());
	}
</script>

<span
	class={['palta-code-input', className]}
	data-slot="code-input"
	data-charset={charset}
	data-complete={code.length === length ? '' : undefined}
	dir="ltr"
>
	{#each { length }, index}
		<span
			class="palta-code-input-slot"
			data-slot="code-input-slot"
			data-group-start={group > 0 && index > 0 && index % group === 0 ? '' : undefined}
			data-filled={shown[index] ? '' : undefined}
			data-selected={index >= start && index < end ? '' : undefined}
			data-active={index === active ? '' : undefined}
			data-caret={index === active ? caret : undefined}
			aria-hidden="true"
		>
			{#if shown[index]}
				<span class="palta-code-input-char">{shown[index]}</span>
			{:else if hint[index]}
				<span class="palta-code-input-placeholder">{hint[index]}</span>
			{/if}
		</span>
	{/each}
	<span class="palta-code-input-clip">
		<input
			bind:this={ref}
			{@attach editing}
			{...rest}
			{autocomplete}
			{form}
			{disabled}
			type="text"
			value={text}
			{placeholder}
			dir="ltr"
			spellcheck="false"
			autocorrect="off"
			autocapitalize={charset === 'base32' ? 'characters' : 'off'}
			inputmode={charset === 'base32' ? 'text' : 'numeric'}
			class="palta-code-input-control"
			data-slot="code-input-control"
		/>
	</span>
	{#if name}
		<input type="hidden" {name} value={code} {form} {disabled} />
	{/if}
</span>
