<!--
@component
A chat input of text and inline labels: a `<div>` that holds the value and the other parts.
Through `bind:this`, `insertLabel`, `updateLabel`, `removeLabel`, `focus`, `clear` and `submit`
edit and send it.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import type { ComposerValue, LabelInit, LabelValue } from '../label/value.js';
	import { ComposerState, setComposer, type LabelPatch } from './composer.svelte.js';
	import type { Trigger } from './trigger.js';
	import type { ComposerQuery, LabelState } from './types.js';
	import './composer.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/** Bindable. Written on every change of the text or the labels. */
		value?: ComposerValue;
		/** Called when the user or a method changes the value, not when the app sets it. */
		onValueChange?: (value: ComposerValue) => void;
		/** Called by the send keys, `Composer.Send` and `submit()` while `canSubmit` holds. */
		onSubmit?: (value: ComposerValue) => void;
		/** Whether the value can be sent. Defaults to: it holds a label or a visible character. */
		// eslint-disable-next-line svelte/require-event-prefix -- returns a decision, not an event callback
		canSubmit?: (value: ComposerValue) => boolean;
		/** Characters that open the picker. */
		triggers?: readonly Trigger[];
		/** Bindable. The open trigger and the text typed after it, or `null`. */
		query?: ComposerQuery | null;
		onQueryChange?: (query: ComposerQuery | null) => void;
		/**
		 * Called with the files pasted into or dropped onto the editor that `accept` lets through.
		 * The labels it returns are inserted where the files landed. Without it such pastes and
		 * drops go on to the elements around the editor.
		 */
		onFiles?: (files: File[]) => LabelInit[] | void;
		/** Called with the pasted or dropped files that `accept` turns away. */
		onReject?: (files: File[]) => void;
		/** File types to take, as in `<input accept>`. */
		accept?: string;
		/** Defaults to true. With false, only the first accepted file goes to `onFiles`. */
		multiple?: boolean;
		/** Renders each label in the editor. Defaults to a `Label` with its text and upload state. */
		label?: Snippet<[LabelValue, LabelState]>;
		/** Makes the editor read-only and turns off sending and the picker. */
		disabled?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable(),
		onValueChange,
		onSubmit,
		canSubmit,
		triggers = [],
		// eslint-disable-next-line @typescript-eslint/no-unused-vars, no-useless-assignment -- written for a binding
		query = $bindable(null),
		onQueryChange,
		onFiles,
		onReject,
		accept,
		multiple = true,
		label,
		disabled = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const config = getConfig();

	const composer = setComposer(
		new ComposerState(`palta-composer-${uid}`, {
			get value() {
				return value;
			},
			setValue(next, notify) {
				value = next;
				if (notify) onValueChange?.(next);
			},
			setQuery(next) {
				query = next;
				onQueryChange?.(next);
			},
			get triggers() {
				return triggers;
			},
			get onSubmit() {
				return onSubmit;
			},
			get canSubmit() {
				return canSubmit;
			},
			get onFiles() {
				return onFiles;
			},
			get onReject() {
				return onReject;
			},
			get accept() {
				return accept;
			},
			get multiple() {
				return multiple;
			},
			get label() {
				return label;
			},
			get disabled() {
				return disabled;
			},
			get dir() {
				return config.dir;
			},
			get messages() {
				return config.messages;
			}
		})
	);

	// A value the app sets replaces the document, which lives outside Svelte's state.
	$effect(() => {
		const next = value;
		untrack(() => composer.receive(next));
	});

	// The editor reads `disabled`, the direction and the triggers when it updates.
	$effect(() => {
		void disabled;
		void config.dir;
		void triggers;
		untrack(() => composer.refresh());
	});

	/** Inserts labels at the selection, or at the end before the editor first has focus. */
	export function insertLabel(...labels: LabelInit[]): string[] {
		return composer.insertLabel(...labels);
	}

	/** Changes a label's text, data or href, or its upload state. Never an undo step. */
	export function updateLabel(id: string, patch: LabelPatch) {
		composer.updateLabel(id, patch);
	}

	export function removeLabel(id: string) {
		composer.removeLabel(id);
	}

	export function focus() {
		composer.focus();
	}

	/** Empties the value and the undo history. */
	export function clear() {
		composer.clear();
	}

	/** Sends the value as `Composer.Send` does. */
	export function submit() {
		composer.submit();
	}
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-composer', className]}
	data-slot="composer"
	data-disabled={disabled ? '' : undefined}
	data-empty={composer.empty ? '' : undefined}
>
	{@render children?.()}
	<span class="palta-composer-status" data-slot="composer-status" role="status"
		>{#key composer.statusCount}{composer.status}{/key}</span
	>
</div>
