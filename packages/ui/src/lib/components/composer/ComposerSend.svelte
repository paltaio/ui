<!--
@component
Sends the value: a primary icon `Button` named by the `send` message, disabled while the value
cannot be sent. A press keeps focus in the editable, so an on-screen keyboard stays up. With a
`child` snippet it renders nothing itself: spread the snippet's `props` onto a button of your own.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import { on } from 'svelte/events';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { iconSend } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import { getComposer } from './composer.svelte.js';
	import type { ComposerSendChildProps } from './types.js';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'disabled'> {
		/** Renders the button onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: ComposerSendChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let { child, children, class: className, ref = $bindable(null), ...rest }: Props = $props();

	const composer = getComposer('Composer.Send');
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const off = [
			on(node, 'mousedown', (event) => event.preventDefault()),
			on(node, 'click', () => composer.submit())
		];
		return () => {
			for (const stop of off) stop();
			if (ref === node) ref = null;
		};
	}

	const sendProps: ComposerSendChildProps = $derived({
		disabled: !composer.canSubmit,
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: sendProps })}
{:else}
	<Button
		variant="primary"
		icon={children ? undefined : iconSend}
		aria-label={children ? undefined : composer.messages.send}
		{...rest}
		{...sendProps}
		class={className}
		data-slot="composer-send"
		{children}
	/>
{/if}
