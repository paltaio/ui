<!--
@component
Expands and collapses the panel, or below the breakpoint opens and closes the sheet. Renders a
small ghost icon button named by the `toggleSidebar` message. With a `child` snippet it renders nothing
itself: spread the snippet's `props` onto a button of your own.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconDock } from '../../icons/index.js';
	import { onTriggerClick } from '../../overlay/trigger.js';
	import Icon from '../icon/Icon.svelte';
	import '../button/button.css';
	import { getSidebarRoot } from './sidebar.svelte.js';
	import type { SidebarTriggerChildProps } from './types.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children'> {
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: SidebarTriggerChildProps }]>;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		child,
		class: className,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	const root = getSidebarRoot('Sidebar.Trigger');
	const config = getConfig();
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		const stop = onTriggerClick(node, () => {
			// Safari does not focus a clicked button. The sheet gives focus back to the element that
			// had it when it opened, so that has to be the trigger.
			node.focus({ preventScroll: true });
			root.toggle();
		});
		return () => {
			stop();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: SidebarTriggerChildProps = $derived({
		'aria-expanded': root.expanded ? 'true' : 'false',
		'aria-controls': root.panelMounted ? root.panelId : undefined,
		'aria-keyshortcuts': root.keyShortcuts,
		'data-state': root.expanded ? 'expanded' : 'collapsed',
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: triggerProps })}
{:else}
	<button
		aria-label={config.messages.toggleSidebar}
		{...rest}
		{...triggerProps}
		{type}
		class={['palta-button', 'palta-sidebar-trigger', className]}
		data-slot="sidebar-trigger"
		data-variant="ghost"
		data-size="sm"
		data-icon-only=""
	>
		<span class="palta-button-hit" data-slot="button-hit" aria-hidden="true"></span>
		<Icon icon={iconDock} />
	</button>
{/if}
