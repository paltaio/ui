<!--
@component
Renders a `Button` that opens and closes the popover, unless a click handler on it calls
`event.preventDefault()`. With a `child` snippet it renders nothing itself: spread the snippet's
`props` onto a button of your own.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import Button from '../button/Button.svelte';
	import { getPopover } from './popover.svelte.js';
	import type { PopoverButtonProps, PopoverTriggerChildProps } from './types.js';

	interface Props extends PopoverButtonProps {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: PopoverTriggerChildProps }]>;
	}

	let { child, children, ref = $bindable(null), ...rest }: Props = $props();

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
	<Button {...rest} {...triggerProps} {children} data-slot="popover-trigger" />
{/if}
