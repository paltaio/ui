<!--
@component
Renders a `<button type="button">` that opens and closes the content. With a `child` snippet it
renders nothing itself: spread the snippet's `props` onto a button of your own, such as a `Button`,
and put that element's attributes on it directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { onTriggerClick } from '../../overlay/trigger.js';
	import { getCollapsibleRoot } from './collapsible.svelte.js';
	import type { CollapsibleTriggerChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'disabled'> {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: CollapsibleTriggerChildProps }]>;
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

	const root = getCollapsibleRoot('Collapsible.Trigger');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const stop = onTriggerClick(node, () => root.toggle());
		return () => {
			stop();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: CollapsibleTriggerChildProps = $derived({
		'aria-expanded': root.open ? 'true' : 'false',
		'aria-controls': root.contentMounted ? root.contentId : undefined,
		'data-state': root.open ? 'open' : 'closed',
		'data-disabled': root.disabled ? '' : undefined,
		disabled: root.disabled,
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
		data-slot="collapsible-trigger"
	>
		{@render children?.()}
	</button>
{/if}
