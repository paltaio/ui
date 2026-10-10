<!--
@component
Renders a `Button` that closes the popover and puts focus back on the trigger, unless a click
handler on it calls `event.preventDefault()`. With a `child` snippet it renders nothing itself:
spread the snippet's `props` onto a button of your own.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import Button from '../button/Button.svelte';
	import { getPopover } from './popover.svelte.js';
	import type { PopoverButtonProps, PopoverCloseChildProps } from './types.js';

	interface Props extends PopoverButtonProps {
		/** Renders the button onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: PopoverCloseChildProps }]>;
	}

	let { child, children, ref = $bindable(null), ...rest }: Props = $props();

	const popover = getPopover('Popover.Close');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const detach = popover.attachClose(node);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const closeProps: PopoverCloseChildProps = { [attachmentKey]: attach };
</script>

{#if child}
	{@render child({ props: closeProps })}
{:else}
	<Button {...rest} {...closeProps} {children} data-slot="popover-close" />
{/if}
