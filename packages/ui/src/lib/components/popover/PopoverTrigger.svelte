<!--
@component
Renders a `<button type="button">` that opens and closes the popover, unless a click handler on it
calls `event.preventDefault()`. With a `child` snippet it renders nothing itself: spread the
snippet's `props` onto a button of your own, such as a `Button`, and put that element's attributes
on it directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getPopover } from './popover.svelte.js';
	import type { PopoverTriggerChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: PopoverTriggerChildProps }]>;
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

	const popover = getPopover('Popover.Trigger');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const detach = popover.attachTrigger(node);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: PopoverTriggerChildProps = $derived({
		'aria-haspopup': 'dialog',
		'aria-expanded': popover.open ? 'true' : 'false',
		'aria-controls': popover.contentNode ? popover.contentId : undefined,
		'data-state': popover.open ? 'open' : 'closed',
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
		data-slot="popover-trigger"
	>
		{@render children?.()}
	</button>
{/if}
