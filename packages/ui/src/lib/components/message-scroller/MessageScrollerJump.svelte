<!--
@component
A small button over the bottom of the viewport that shows while the end of the transcript is out of
view, and scrolls to the end. With a `child` snippet it renders nothing itself: spread the
snippet's `props` onto a button of your own.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconDown } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import '../button/button.css';
	import { getMessageScroller } from './message-scroller.svelte.js';
	import type { MessageScrollerJumpChildProps } from './types.js';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'type'> {
		/** The visible text and the name, such as a count of new messages. Defaults to `jumpToLatest`. */
		label?: string;
		/**
		 * `smooth` glides to the end; under reduced motion it goes at once all the same. In Firefox,
		 * wheel and keyboard scrolling do not stop the glide.
		 */
		behavior?: 'instant' | 'smooth';
		/**
		 * Renders the control onto an element of your own. `class` goes into its `props`; `label`,
		 * `onclick`, and any other props or attributes go unused.
		 */
		child?: Snippet<[{ props: MessageScrollerJumpChildProps }]>;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		label,
		behavior = 'instant',
		child,
		class: className,
		ref = $bindable(null),
		onclick,
		...rest
	}: Props = $props();

	const scroller = getMessageScroller('MessageScroller.Jump');
	const config = getConfig();
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const stop = scroller.attachJump(node);
		return () => {
			stop();
			if (ref === node) ref = null;
		};
	}

	const jumpProps: MessageScrollerJumpChildProps = $derived({
		type: 'button',
		onclick: (event: MouseEvent) => {
			if (!event.defaultPrevented) scroller.jump(behavior === 'smooth', event.timeStamp);
		},
		class: ['palta-message-scroller-jump', className],
		'data-slot': 'message-scroller-jump',
		'data-state': scroller.atEnd ? 'hidden' : 'visible',
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: jumpProps })}
{:else}
	<button
		{...rest}
		{...jumpProps}
		class={['palta-button', jumpProps.class]}
		data-size="sm"
		onclick={(event) => {
			onclick?.(event);
			jumpProps.onclick(event);
		}}
	>
		<Icon icon={iconDown} />
		<span class="palta-button-label">{label ?? config.messages.jumpToLatest}</span>
	</button>
{/if}
