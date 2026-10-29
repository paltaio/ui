<!--
@component
Renders a `<button type="button">` that opens the dialog, unless a click handler on it calls
`event.preventDefault()`. With a `child` snippet it renders nothing itself: spread the snippet's
`props` onto a button of your own, such as a `Button`, and put that element's attributes on it
directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { onTriggerClick } from '../../overlay/trigger.js';
	import { getDialogRoot } from './dialog.svelte.js';
	import type { DialogTriggerChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: DialogTriggerChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		child,
		children,
		class: className,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	const root = getDialogRoot('Dialog.Trigger or AlertDialog.Trigger');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		root.triggerNode = node;
		const stop = onTriggerClick(node, () => root.setOpen(true));
		return () => {
			stop();
			if (ref === node) ref = null;
			if (root.triggerNode === node) root.triggerNode = null;
		};
	}

	const triggerProps: DialogTriggerChildProps = $derived({
		'aria-haspopup': 'dialog',
		'aria-expanded': root.open ? 'true' : 'false',
		'aria-controls': root.contentMounted ? root.contentId : undefined,
		'data-state': root.open ? 'open' : 'closed',
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: triggerProps })}
{:else}
	<button
		{...rest}
		{...triggerProps}
		{type}
		class={['palta-plain-button', className]}
		data-slot={`${root.slot}-trigger`}
	>
		{@render children?.()}
	</button>
{/if}
