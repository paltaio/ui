<!--
@component
Renders a `<button type="button">` that opens the menu. With a `child` snippet it renders nothing
itself: spread the snippet's `props` onto a button of your own, such as a `Button`, and put that
element's attributes on it directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getMenu } from './dropdown-menu.svelte.js';
	import type { DropdownMenuTriggerChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'id'> {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: DropdownMenuTriggerChildProps }]>;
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

	const menu = getMenu('DropdownMenu.Trigger');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const detach = menu.attachTrigger(node);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: DropdownMenuTriggerChildProps = $derived({
		id: menu.triggerId,
		'aria-haspopup': 'menu',
		'aria-expanded': menu.open ? 'true' : 'false',
		'aria-controls': menu.contentNode ? menu.contentId : undefined,
		'data-state': menu.open ? 'open' : 'closed',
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
		data-slot="dropdown-menu-trigger"
	>
		{@render children?.()}
	</button>
{/if}
