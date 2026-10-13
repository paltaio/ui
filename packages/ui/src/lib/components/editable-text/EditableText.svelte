<!--
@component
Text that turns into a field where it stands, to edit it in place, such as a name or a queued
message. One line uses an `Input`, `multiline` a `Textarea`. The app toggles `editing`, usually
from its own button, and `editOn` lets a click or double click on the text start editing too; the
user commits or cancels from the field. Turning `editing` off from the app commits too. `class`
and other attributes go to the outer `<div>`.
-->
<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import { isComposing } from '../../keys/composition.js';
	import { milliseconds } from '../../motion/time.js';
	import Input from '../input/Input.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import './editable-text.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/** Bindable. Follows the field as the user types. */
		value?: string;
		/** Bindable. Shows the field. */
		editing?: boolean;
		/**
		 * Lets a click or a double click on the text start editing, with the caret where it landed,
		 * and makes the text a button that Enter, Space, F2 and a screen reader's click start editing
		 * from, with the caret at the end.
		 */
		editOn?: 'click' | 'dblclick';
		/** Called when the user starts editing from the text, commits, or cancels. */
		onEditingChange?: (editing: boolean) => void;
		/** Called on a commit: a key, leaving the field, or `editing` turned off by the app. */
		onCommit?: (value: string) => void;
		/** Called when the user cancels with Escape, after the value is put back. */
		onCancel?: () => void;
		/** Edits in a `Textarea` that opens a line taller than the text. Defaults to one line. */
		multiline?: boolean;
		/** Lines the multiline field grows to before it scrolls. */
		maxRows?: number;
		/** Shown in place of an empty value, in the text and in the field. */
		placeholder?: string;
		/** The accessible name of the field. */
		label: string;
		disabled?: boolean;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable(''),
		editing = $bindable(false),
		editOn,
		onEditingChange,
		onCommit,
		onCancel,
		multiline = false,
		maxRows,
		placeholder,
		label,
		disabled = false,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	/** `leaving` shows the text in place, hidden, under the field as the field fades out. */
	type Phase = 'view' | 'edit' | 'leaving';

	let phase: Phase = $state(untrack(() => editing) ? 'edit' : 'view');
	/** Set while the height and the field's look animate. */
	let animating = $state(false);
	/** Lines of the multiline field: the lines of the text when editing starts, and one to type on. */
	let rows = $state(untrack(() => Math.min(value.split('\n').length + 1, maxRows ?? Infinity)));
	let view: HTMLElement | null = $state(null);
	let input: HTMLInputElement | null = $state(null);
	let textarea: HTMLTextAreaElement | null = $state(null);

	const field = () => (multiline ? textarea : input);
	const shown = $derived(value || placeholder || '');
	/** Set when a press or a key on the text starts editing. */
	const interactive = $derived(editOn !== undefined && !disabled);
	const config = getConfig();
	const id = $props.id();

	/** The value when editing started, which a cancel puts back. */
	let initial = untrack(() => value);
	/** The element that had focus before editing started. */
	let returnTo: HTMLElement | null = null;
	let animations: Animation[] = [];
	let generation = 0;
	/** Set while a mouse button or pointer is down. */
	let pressing = false;
	/** Set when focus left the field during a press, whose end then commits. */
	let leftOnPress = false;
	let commitTimer: ReturnType<typeof setTimeout> | undefined;

	/** The element that draws the field's fill, edge, shadow and focus ring. */
	const box = (control: HTMLElement | null) =>
		control?.closest<HTMLElement>('[data-slot="input"], [data-slot="textarea"]') ?? null;

	const bare = { backgroundColor: 'transparent', boxShadow: 'none', outlineColor: 'transparent' };

	function look(element: HTMLElement) {
		const { backgroundColor, boxShadow, outlineColor } = getComputedStyle(element);
		return { backgroundColor, boxShadow, outlineColor };
	}

	/** The lines the text takes up, wrapped at the width the field wraps at. */
	function lines(element: HTMLElement) {
		const style = getComputedStyle(element);
		const content =
			element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
		return Math.max(1, Math.round(content / parseFloat(style.lineHeight)));
	}

	/**
	 * Focuses the field with the caret at `at`, or at the end. A multiline field stays scrolled to
	 * its first line, where the text was, until the user types.
	 */
	function focusField(control: HTMLInputElement | HTMLTextAreaElement, at: number | null) {
		control.focus();
		const offset = Math.min(at ?? Infinity, control.value.length);
		control.setSelectionRange(offset, offset);
		if (multiline) control.scrollTop = 0;
	}

	/** The offset in the value of the point `x`, `y` on the text, or its end. */
	function caretAt(x: number, y: number) {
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
		if (!value || !view || !node || !view.contains(node)) return value.length;
		const range = document.createRange();
		range.setStart(view, 0);
		range.setEnd(node, offset);
		return Math.min(range.toString().length, value.length);
	}

	/** Starts editing from the text, which focus goes back to after a commit or cancel by key. */
	function start(at: number | null) {
		if (!interactive || editing) return;
		view?.focus({ preventScroll: true });
		swap(true, at);
		editing = true;
		onEditingChange?.(true);
	}

	function onviewpress(event: MouseEvent) {
		// A click from a key or a screen reader has no press count and starts editing in both modes.
		if (event.detail === 0) start(null);
		else if (event.type === editOn) start(caretAt(event.clientX, event.clientY));
	}

	/**
	 * Keeps the press that starts editing from selecting text: the word a double click selects, or
	 * a drag before a click. A single press with `editOn: 'dblclick'` still selects, to copy text.
	 */
	function onviewmousedown(event: MouseEvent) {
		if (interactive && (editOn === 'click' || event.detail > 1)) event.preventDefault();
	}

	function onviewkeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'F2') return;
		if (!interactive) return;
		event.preventDefault();
		start(null);
	}

	/** Gives focus back to the element that had it before editing, and returns whether it took it. */
	function giveBack() {
		const target = returnTo;
		returnTo = null;
		if (target?.isConnected && !ref?.contains(target)) target.focus();
		return target !== null && document.activeElement === target;
	}

	/**
	 * Swaps the text and the field. The container animates from its height now, mid-animation
	 * too, to the height of what it shows next, and the field stretches to it, so the rows around
	 * follow. The field's look fades in or out from where it is. The text keeps its place: the
	 * text in view mode has the field's metrics, so it sits where the field's text will be. `at` is
	 * where the caret goes in the field that opens, or the end.
	 */
	async function swap(enter: boolean, at: number | null = null) {
		const node = ref;
		const current = ++generation;
		const control = untrack(field);
		const from = node?.getBoundingClientRect().height ?? 0;
		const chrome = box(control);
		const before = chrome && phase !== 'view' ? look(chrome) : bare;
		const hadFocus = !enter && node?.contains(document.activeElement);
		let returned = false;
		for (const animation of animations) animation.cancel();
		animations = [];

		if (enter) {
			initial = value;
			if (view && multiline) rows = Math.min(lines(view) + 1, maxRows ?? Infinity);
			const active = document.activeElement;
			returnTo =
				active instanceof HTMLElement && active !== document.body && !node?.contains(active)
					? active
					: null;
			phase = 'edit';
			animating = false;
		} else {
			phase = 'leaving';
			animating = true;
			// The text it turns into starts at the first line.
			if (control && multiline) control.scrollTop = 0;
			if (hadFocus) returned = giveBack();
		}
		await tick();
		if (current !== generation || !node) return;

		const next = untrack(field);
		if (enter && next) focusField(next, at);
		if (hadFocus && !returned) view?.focus();
		const to = node.getBoundingClientRect().height;
		const target = box(next);
		const end = enter && target ? look(target) : bare;

		const style = getComputedStyle(node);
		const duration = milliseconds(style.getPropertyValue('--palta-editable-text-time'));
		if (duration > 0) {
			animating = true;
			await tick();
			if (current !== generation) return;
			const timing = { duration, easing: style.getPropertyValue('--palta-ease-standard').trim() };
			animations = [node.animate({ height: [`${from}px`, `${to}px`] }, timing)];
			if (target) animations.push(target.animate([before, end], { ...timing, fill: 'forwards' }));
			await Promise.allSettled(animations.map((animation) => animation.finished));
			if (current !== generation) return;
		}
		for (const animation of animations) animation.cancel();
		animations = [];
		animating = false;
		if (!enter) phase = 'view';
	}

	// Runs before the update renders, so the text is measured as it was, in the layout it had.
	$effect.pre(() => {
		const next = editing;
		untrack(() => {
			if (next === (phase === 'edit')) return;
			swap(next);
			// The app turned editing off, which commits the text as it is.
			if (!next) onCommit?.(value);
		});
	});

	// Stops an animation in progress when the component unmounts.
	$effect(() => () => {
		generation++;
		for (const animation of animations) animation.cancel();
	});

	// While editing, follows presses, so focus taken by a press commits after the press's click,
	// and commits when focus moves on from the element editing started from. On touch, focus moves
	// at the mousedown that follows pointerup, which the mouse pair covers; the pointer pair covers
	// presses whose mouse events a preventDefault on pointerdown suppresses.
	$effect(() => {
		if (phase !== 'edit') return;
		const capture = { capture: true };
		const stops = [
			on(window, 'pointerdown', press, capture),
			on(window, 'mousedown', press, capture),
			on(window, 'pointerup', release, capture),
			on(window, 'pointercancel', release, capture),
			on(window, 'mouseup', release, capture)
		];
		if (returnTo) stops.push(on(returnTo, 'focusout', leave));
		return () => {
			for (const stop of stops) stop();
			clearTimeout(commitTimer);
			pressing = leftOnPress = false;
		};
	});

	/** Only a primary press ends in the click that the commit waits for. */
	function press(event: MouseEvent) {
		if (event.button === 0) pressing = true;
	}

	function release() {
		pressing = false;
		if (!leftOnPress) return;
		leftOnPress = false;
		// Runs after the click of the press, which may have turned editing off already.
		commitTimer = setTimeout(() => {
			if (!ref?.contains(document.activeElement)) finish(true);
		});
	}

	/**
	 * Commits when focus leaves the field. Focus on the element that had it before editing, such
	 * as the app's edit button, keeps editing on, so that button turns editing off with one commit;
	 * focus that moves on from there commits. Focus that leaves the window keeps editing on.
	 */
	function leave(event: FocusEvent) {
		const to = event.relatedTarget;
		if (phase !== 'edit' || !document.hasFocus()) return;
		if (to instanceof Node && (ref?.contains(to) || to === returnTo)) return;
		if (pressing) leftOnPress = true;
		else finish(true);
	}

	function finish(commit: boolean) {
		if (phase !== 'edit' || !editing) return;
		if (!commit) value = initial;
		swap(false);
		editing = false;
		onEditingChange?.(false);
		if (commit) onCommit?.(value);
		else onCancel?.();
	}

	function onkeydown(event: KeyboardEvent) {
		if (isComposing(event)) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			finish(false);
		} else if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			finish(true);
		}
	}
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-editable-text', className]}
	data-slot="editable-text"
	data-state={editing ? 'editing' : 'view'}
	data-multiline={multiline ? '' : undefined}
	data-disabled={disabled ? '' : undefined}
	data-animating={animating ? '' : undefined}
	data-edit-on={interactive ? editOn : undefined}
>
	{#if phase !== 'edit'}
		<svelte:element
			this={multiline ? 'div' : 'span'}
			bind:this={view}
			tabindex={interactive ? 0 : -1}
			role={interactive ? 'button' : undefined}
			aria-describedby={interactive && editOn === 'dblclick' ? `${id}-hint` : undefined}
			class="palta-editable-text-view"
			data-slot="editable-text-view"
			data-placeholder={value ? undefined : ''}
			onclick={onviewpress}
			ondblclick={onviewpress}
			onmousedown={onviewmousedown}
			onkeydown={onviewkeydown}
		>
			{#if multiline}
				{shown}
			{:else}
				<span class="palta-editable-text-value">{shown}</span>
			{/if}
		</svelte:element>
	{/if}
	{#if interactive && editOn === 'dblclick'}
		<span id="{id}-hint" hidden>{config.messages.editOnDoubleClick}</span>
	{/if}
	{#if phase !== 'view'}
		{#if multiline}
			<Textarea
				bind:ref={textarea}
				bind:value={() => value, (next) => (value = next ?? '')}
				{rows}
				{maxRows}
				{placeholder}
				{disabled}
				inert={phase === 'leaving'}
				aria-label={label}
				aria-keyshortcuts="Control+Enter Meta+Enter Escape"
				class="palta-editable-text-field"
				{onkeydown}
				onblur={leave}
			/>
		{:else}
			<Input
				bind:ref={input}
				bind:value={() => value, (next) => (value = String(next ?? ''))}
				{placeholder}
				{disabled}
				inert={phase === 'leaving'}
				aria-label={label}
				class="palta-editable-text-field"
				{onkeydown}
				onblur={leave}
			/>
		{/if}
	{/if}
</div>
