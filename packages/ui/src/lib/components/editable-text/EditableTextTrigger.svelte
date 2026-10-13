<!--
@component
Renders a `<button type="button">` that starts editing, with the caret at the end, and commits
while editing, unless a click handler on it calls `event.preventDefault()`. With a `child` snippet
it renders nothing itself: spread the snippet's `props` onto a button of your own, such as a
`Button`, and put that element's attributes on it directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import EditableTextButton from './EditableTextButton.svelte';
	import { getEditableText } from './editable-text.svelte.js';
	import type { EditableTextTriggerChildProps } from './types.js';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'disabled'> {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: EditableTextTriggerChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let { ref = $bindable(null), ...rest }: Props = $props();

	const state = getEditableText('EditableText.Trigger');
	const attributes: Pick<EditableTextTriggerChildProps, 'data-state'> = $derived({
		'data-state': state.editing ? 'editing' : 'view'
	});
</script>

<EditableTextButton bind:ref {...rest} kind="trigger" {attributes} />
