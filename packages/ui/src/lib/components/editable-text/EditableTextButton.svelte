<!--
@component
The button behind `EditableText.Trigger` and `EditableText.Cancel`. The `child` snippet's props are
`attributes` and the props both parts share.
-->
<script lang="ts" generics="Attributes extends object">
	import { untrack, type Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getEditableText } from './editable-text.svelte.js';
	import type { EditableTextCancelChildProps } from './types.js';
	import '../../overlay/plain-button.css';

	const names = { trigger: 'EditableText.Trigger', cancel: 'EditableText.Cancel' };

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'disabled'> {
		kind: keyof typeof names;
		/** Attributes of this part alone, set on the button and passed to `child`. */
		attributes: Attributes;
		child?: Snippet<[{ props: Attributes & EditableTextCancelChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		kind,
		attributes,
		child,
		children,
		class: className,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	const state = getEditableText(untrack(() => names[kind]));
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const stop = state.connect(node, kind);
		return () => {
			stop();
			if (ref === node) ref = null;
		};
	}

	const buttonProps: Attributes & EditableTextCancelChildProps = $derived({
		...attributes,
		'data-disabled': state.disabled ? '' : undefined,
		disabled: state.disabled,
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: buttonProps })}
{:else}
	<button
		{...rest}
		{...buttonProps}
		{type}
		class={['palta-plain-button', className]}
		data-slot="editable-text-{kind}"
	>
		{@render children?.()}
	</button>
{/if}
