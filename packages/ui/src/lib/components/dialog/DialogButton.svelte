<!--
@component
The button behind `Dialog.Close`, `AlertDialog.Cancel`, and `AlertDialog.Action`: a click closes
the dialog unless a click handler on it calls `event.preventDefault()`.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getDialogRoot } from './dialog.svelte.js';
	import type { DialogCloseChildProps } from './types.js';

	const names = {
		close: 'Dialog.Close',
		cancel: 'AlertDialog.Cancel',
		action: 'AlertDialog.Action'
	};

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
		part: keyof typeof names;
		/** Renders the button onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: DialogCloseChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		part,
		child,
		children,
		class: className,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	const root = getDialogRoot(untrack(() => names[part]));
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		// Svelte runs `onclick` attributes from a listener at the app root, after listeners on the
		// element itself. A listener on the dialog runs the ones below it first, so they can prevent
		// the close.
		const stop = on(node.closest('dialog') ?? node, 'click', (event) => {
			if (event.target instanceof Node && node.contains(event.target) && !event.defaultPrevented) {
				root.setOpen(false);
			}
		});
		return () => {
			stop();
			if (ref === node) ref = null;
		};
	}

	// Native dialogs focus a descendant with `autofocus` when they open.
	const buttonProps: DialogCloseChildProps = $derived(
		part === 'cancel' ? { autofocus: true, [attachmentKey]: attach } : { [attachmentKey]: attach }
	);
	const slot = $derived(part === 'close' ? `${root.slot}-close` : `alert-dialog-${part}`);
</script>

{#if child}
	{@render child({ props: buttonProps })}
{:else}
	<button {...rest} {...buttonProps} {type} class={className} data-slot={slot}>
		{@render children?.()}
	</button>
{/if}
