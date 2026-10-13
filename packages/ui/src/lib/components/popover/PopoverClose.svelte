<!--
@component
Renders a `<button type="button">` that closes the popover and puts focus back on the trigger,
unless a click handler on it calls `event.preventDefault()`. With a `child` snippet it renders
nothing itself: spread the snippet's `props` onto a button of your own, such as a `Button`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getPopover } from './popover.svelte.js';
	import type { PopoverCloseChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
		/** Renders the button onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: PopoverCloseChildProps }]>;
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
	<button
		{...rest}
		{...closeProps}
		{type}
		class={['palta-plain-button', className]}
		data-slot="popover-close"
	>
		{@render children?.()}
	</button>
{/if}
