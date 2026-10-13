<!--
@component
The text, and the field that edits it in the same place while editing: an `<input>`, or a
`<textarea>` with `multiline`. Renders a `<span>` box, which gets `class` and the attributes it
does not name. One per `EditableText.Root`.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import { isComposing } from '../../keys/composition.js';
	import { getEditableText } from './editable-text.svelte.js';
	import '../input/input.css';
	import './editable-text.css';

	interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children'> {
		/** The accessible name of the field. */
		label: string;
		/** Edits in a `<textarea>`, which Enter adds lines to. */
		multiline?: boolean;
		/** Multiline: lines the text shows and the field grows to before it scrolls. */
		maxRows?: number;
		/** Shown for an empty value, in the text and in the field. */
		placeholder?: string;
		/**
		 * Lets a click or a double click on the text start editing, with the caret where it landed,
		 * and makes the text a button that Enter, Space and F2 start editing from.
		 */
		editOn?: 'click' | 'dblclick';
		class?: ClassValue;
		ref?: HTMLSpanElement | null;
	}

	let {
		label,
		multiline = false,
		maxRows,
		placeholder,
		editOn,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const state = getEditableText('EditableText.Field');
	const config = getConfig();
	const id = $props.id();
	const interactive = $derived(editOn !== undefined && !state.disabled);
	/** With `editOn`, the text is a button. Without it, it can still take focus when editing ends. */
	const role = $derived(
		interactive
			? { role: 'button', tabindex: state.editing ? -1 : 0 }
			: { role: undefined, tabindex: -1 }
	);

	function box(node: HTMLElement) {
		state.field = node;
		return () => {
			if (state.field === node) state.field = null;
		};
	}

	function preview(node: HTMLElement) {
		state.preview = node;
		return () => {
			if (state.preview === node) state.preview = null;
		};
	}

	/** Focuses the field as it mounts, with the caret where editing started it, or at the end. */
	function control(node: HTMLInputElement | HTMLTextAreaElement) {
		// Runs once per mount: the value read here must not rerun it as the user types.
		const caret = untrack(() => state.opened());
		node.focus();
		const offset = Math.min(caret ?? Infinity, node.value.length);
		node.setSelectionRange(offset, offset);
		return on(node, 'focusout', (event) => state.leave(event));
	}

	/** The offset in the value of the point `x`, `y` on the text, or its end. */
	function caretAt(x: number, y: number) {
		const view = state.preview;
		let node: Node | null = null;
		let offset = 0;
		if (typeof document.caretPositionFromPoint === 'function') {
			const position = document.caretPositionFromPoint(x, y);
			if (position) ({ offsetNode: node, offset } = position);
		} else if (typeof document.caretRangeFromPoint === 'function') {
			const range = document.caretRangeFromPoint(x, y);
			if (range) ({ startContainer: node, startOffset: offset } = range);
		}
		// The text shows the placeholder for an empty value.
		if (!state.value || !view || !node || !view.contains(node)) return state.value.length;
		const range = document.createRange();
		range.setStart(view, 0);
		range.setEnd(node, offset);
		return Math.min(range.toString().length, state.value.length);
	}

	function onpreviewpress(event: MouseEvent) {
		if (!interactive) return;
		// A click from a key or a screen reader has no press count and starts editing in both modes.
		if (event.detail === 0) state.edit(state.preview, null);
		else if (event.type === editOn)
			state.edit(state.preview, caretAt(event.clientX, event.clientY));
	}

	/**
	 * Keeps the press that starts editing from selecting text: the word a double click selects, or
	 * a drag before a click. A single press with `editOn: 'dblclick'` still selects, to copy text.
	 * The text takes the focus the prevented press keeps from moving, so a field editing elsewhere
	 * commits before this one starts.
	 */
	function onpreviewmousedown(event: MouseEvent) {
		if (!interactive || (editOn !== 'click' && event.detail < 2)) return;
		event.preventDefault();
		state.preview?.focus();
	}

	function onpreviewkeydown(event: KeyboardEvent) {
		if (!interactive || (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'F2')) return;
		event.preventDefault();
		state.edit(state.preview, null);
	}

	function onkeydown(event: KeyboardEvent) {
		if (isComposing(event)) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			state.cancel();
		} else if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			state.submit();
		}
	}

	/*
	 * Focus is restored in two phases around a DOM update. When editing turns off with focus in the
	 * field or its buttons, the update removes the field, and with it the focus, and no event
	 * reports where focus was. The first effect sees focus before the update and the second after
	 * it, and gives focus that fell to the page back to the return target.
	 */
	let restoreFocus = false;

	$effect.pre(() => {
		if (!state.editing) {
			const active = document.activeElement;
			restoreFocus = active !== null && state.contains(active);
		}
	});

	$effect(() => {
		if (state.editing || !restoreFocus) return;
		restoreFocus = false;
		const active = document.activeElement;
		if (active === null || active === document.body) state.returnTarget()?.focus();
	});
</script>

<span
	bind:this={ref}
	{@attach box}
	{...rest}
	class={['palta-editable-text', className]}
	data-slot="editable-text"
	data-state={state.editing ? 'editing' : 'view'}
	data-multiline={multiline ? '' : undefined}
	data-disabled={state.disabled ? '' : undefined}
	data-edit-on={interactive ? editOn : undefined}
	style:--palta-editable-text-max-rows={multiline ? maxRows : undefined}
>
	<span
		{@attach preview}
		class="palta-editable-text-preview"
		data-slot="editable-text-preview"
		data-placeholder={state.value ? undefined : ''}
		{...role}
		aria-describedby={interactive && editOn === 'dblclick' ? `${id}-hint` : undefined}
		aria-hidden={state.editing ? 'true' : undefined}
		onclick={onpreviewpress}
		ondblclick={onpreviewpress}
		onmousedown={onpreviewmousedown}
		onkeydown={onpreviewkeydown}>{state.value || placeholder || ''}</span
	>
	{#if interactive && editOn === 'dblclick'}
		<span id="{id}-hint" hidden>{config.messages.editOnDoubleClick}</span>
	{/if}
	{#if state.editing}
		{#if multiline}
			<textarea
				{@attach control}
				bind:value={() => state.value, (next) => (state.value = next)}
				rows="1"
				{placeholder}
				disabled={state.disabled}
				aria-label={label}
				aria-keyshortcuts="Control+Enter Meta+Enter Escape"
				class="palta-editable-text-input"
				data-slot="editable-text-input"
				{onkeydown}></textarea>
		{:else}
			<input
				{@attach control}
				bind:value={() => state.value, (next) => (state.value = next)}
				type="text"
				{placeholder}
				disabled={state.disabled}
				aria-label={label}
				aria-keyshortcuts="Enter Escape"
				class="palta-editable-text-input"
				data-slot="editable-text-input"
				{onkeydown}
			/>
		{/if}
	{/if}
</span>
