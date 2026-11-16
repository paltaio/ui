<!--
@component
Renders a `<button type="button">` that opens the card on hover, keyboard focus or a press. A click
handler on it that calls `event.preventDefault()` cancels the press only. The button takes the text
style of its parent, with a dotted underline unless `underline` is `false`. With a `child` snippet
it renders nothing itself: spread the snippet's `props` onto a button of your own and put that
element's attributes on it directly.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getHoverCard } from './hover-card.svelte.js';
	import type { HoverCardTriggerChildProps } from './types.js';
	import '../../overlay/plain-button.css';
	import './hover-card.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
		/** Draws the dotted underline. Defaults to `true`. */
		underline?: boolean;
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: HoverCardTriggerChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		underline = true,
		child,
		children,
		class: className,
		ref = $bindable(null),
		type = 'button',
		'aria-describedby': describedBy,
		...rest
	}: Props = $props();

	const card = getHoverCard('HoverCard.Trigger');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const detach = card.attachTrigger(node);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: HoverCardTriggerChildProps = $derived({
		'aria-haspopup': 'dialog',
		'aria-expanded': card.open ? 'true' : 'false',
		'aria-controls': card.contentNode ? card.contentId : undefined,
		'aria-describedby':
			[card.open ? card.contentId : undefined, describedBy].filter(Boolean).join(' ') || undefined,
		'data-state': card.open ? 'open' : 'closed',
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
		class={['palta-plain-button', 'palta-hover-card-trigger', className]}
		data-slot="hover-card-trigger"
		data-underline={underline ? '' : undefined}
	>
		{@render children?.()}
	</button>
{/if}
