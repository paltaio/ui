<!--
@component
Renders a `<button type="button">` that opens the tooltip on hover and keyboard focus. With a
`child` snippet it renders nothing itself: spread the snippet's `props` onto the element to use,
such as a `Button`, and put that element's attributes on it directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getTooltipRoot } from './tooltip.svelte.js';
	import type { TooltipTriggerChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: TooltipTriggerChildProps }]>;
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
		'aria-describedby': describedBy,
		...rest
	}: Props = $props();

	const root = getTooltipRoot('Tooltip.Trigger');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const detach = root.attachTrigger(node);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: TooltipTriggerChildProps = $derived({
		'aria-describedby':
			[root.open && root.describesTrigger ? root.contentId : undefined, describedBy]
				.filter(Boolean)
				.join(' ') || undefined,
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
		data-slot="tooltip-trigger"
	>
		{@render children?.()}
	</button>
{/if}
