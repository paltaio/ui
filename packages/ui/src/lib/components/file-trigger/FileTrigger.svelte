<!--
@component
Renders a `<button type="button">` that opens the system file picker, unless a click handler on it
calls `event.preventDefault()`. A hidden file input after it does the picking. With a `child`
snippet it renders no button: spread the snippet's `props` onto a button of your own, such as a
`Button`, and put that element's attributes on it directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { splitFiles } from '../../files/accept.js';
	import { onTriggerClick } from '../../overlay/trigger.js';
	import type { FileTriggerChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'disabled'> {
		/** Called with the picked files that `accept` lets through. */
		onFiles: (files: File[]) => void;
		/** Called with the picked files that `accept` turns away. */
		onReject?: (files: File[]) => void;
		/** File types to offer and take, as in `<input accept>`. */
		accept?: string;
		/** Defaults to true. With false the picker takes one file. */
		multiple?: boolean;
		disabled?: boolean;
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: FileTriggerChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		onFiles,
		onReject,
		accept,
		multiple = true,
		disabled = false,
		child,
		children,
		class: className,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	let input = $state<HTMLInputElement>();
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const stop = onTriggerClick(node, () => {
			if (!disabled) input?.click();
		});
		return () => {
			stop();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: FileTriggerChildProps = $derived({ disabled, [attachmentKey]: attach });

	function onchange(event: Event & { currentTarget: HTMLInputElement }) {
		const files = Array.from(event.currentTarget.files ?? []);
		// Without a value, picking the same file again fires another change.
		event.currentTarget.value = '';
		if (disabled || files.length === 0) return;
		const { accepted, rejected } = splitFiles(files, accept, multiple);
		if (accepted.length > 0) onFiles(accepted);
		if (rejected.length > 0) onReject?.(rejected);
	}
</script>

<!-- Nothing between the trigger and the input, so text right after the trigger keeps its spacing. -->
{#if child}
	{@render child({ props: triggerProps })}
{:else}
	<button
		{...rest}
		{...triggerProps}
		{type}
		class={['palta-plain-button', className]}
		data-slot="file-trigger"
	>
		{@render children?.()}
	</button>
{/if}<input
	bind:this={input}
	type="file"
	{accept}
	{multiple}
	{disabled}
	hidden
	data-slot="file-trigger-input"
	{onchange}
/>
