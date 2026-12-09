<!--
@component
The area a right-click, a long press, or the keyboard's menu key opens the menu over. Renders a
`<div>`. With a `child` snippet it renders nothing itself: spread the snippet's `props` onto an
element of your own, such as a `Table.Row` for a table row, and put that element's attributes on it
directly.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getMenu } from '../dropdown-menu/dropdown-menu.svelte.js';
	import { ContextArea } from './context-menu.svelte.js';
	import type { ContextMenuTriggerChildProps } from './types.js';
	import './context-menu.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		/** The area opens nothing; a right-click or long press gets the browser's own behavior. */
		disabled?: boolean;
		/** Renders the area onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: ContextMenuTriggerChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		disabled = false,
		child,
		children,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const menu = getMenu('ContextMenu.Trigger');
	const area = new ContextArea(menu, () => disabled);
	const attachmentKey = createAttachmentKey();

	$effect(() => {
		if (disabled) untrack(() => area.cancel());
	});

	// The click a long press stopped may never come; the next tap after the menu closes goes through.
	$effect(() => {
		if (!menu.open) untrack(() => area.disarm());
	});

	function attach(node: HTMLElement) {
		ref = node;
		const detach = area.attach(node);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: ContextMenuTriggerChildProps = $derived({
		'data-context-menu-area': disabled ? 'disabled' : '',
		// Area styles key on this so `data-state` changes do not recheck broad descendants such as
		// table cells.
		'data-context-menu-open': menu.open ? '' : undefined,
		'data-state': menu.open ? 'open' : 'closed',
		'data-touch-press': area.touchPress ? '' : undefined,
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: triggerProps })}
{:else}
	<div
		{...rest}
		{...triggerProps}
		class={className}
		data-slot="context-menu-trigger"
		data-disabled={disabled ? '' : undefined}
	>
		{@render children?.()}
	</div>
{/if}
