<!--
@component
Renders a `<button type="button">` that cancels editing, unless a click handler on it calls
`event.preventDefault()`. It does nothing while not editing. With a `child` snippet it renders
nothing itself: spread the snippet's `props` onto a button of your own, such as a `Button`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import EditableTextButton from './EditableTextButton.svelte';
	import type { EditableTextCancelChildProps } from './types.js';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'disabled'> {
		/** Renders the button onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: EditableTextCancelChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let { ref = $bindable(null), ...rest }: Props = $props();
</script>

<EditableTextButton bind:ref {...rest} kind="cancel" attributes={{}} />
