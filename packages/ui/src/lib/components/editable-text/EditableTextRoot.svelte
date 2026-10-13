<!--
@component
Holds the value and editing state of one piece of text edited in place, and connects its
`EditableText.Field`, `EditableText.Trigger` and `EditableText.Cancel`. Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { EditableTextState, setEditableText } from './editable-text.svelte.js';

	interface Props {
		/** Bindable. Follows the field as the user types. */
		value?: string;
		/** Bindable. Shows the field. */
		editing?: boolean;
		/** Called when the user starts editing, commits, or cancels. */
		onEditingChange?: (editing: boolean) => void;
		/** Called when the user commits. */
		onCommit?: (value: string) => void;
		/** Called when the user cancels, after the value is put back. */
		onCancel?: () => void;
		/** Keeps the text from being edited, and disables the field and the buttons. */
		disabled?: boolean;
		children?: Snippet;
	}

	let {
		value = $bindable(''),
		editing = $bindable(false),
		onEditingChange,
		onCommit,
		onCancel,
		disabled = false,
		children
	}: Props = $props();

	setEditableText(
		new EditableTextState({
			get value() {
				return value;
			},
			set value(next) {
				value = next;
			},
			get editing() {
				return editing;
			},
			get disabled() {
				return disabled;
			},
			setEditing(next) {
				editing = next;
				onEditingChange?.(next);
			},
			onCommit: (committed) => onCommit?.(committed),
			onCancel: () => onCancel?.()
		})
	);
</script>

{@render children?.()}
