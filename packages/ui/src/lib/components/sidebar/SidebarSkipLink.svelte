<!--
@component
A link past the panel to the page's main content. Put it first in `Sidebar.Root`. It shows only
while focused, over the top of the panel. Activated, it moves focus to `target`, else the first
`<main>` in `Sidebar.Inset`, else the inset, and leaves the address as it is.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAnchorAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import { focusableSelector } from '../../focus/tabbable.js';
	import Button from '../button/Button.svelte';
	import { getSidebarRoot } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<
		HTMLAnchorAttributes,
		'class' | 'children' | 'href' | 'type' | 'target'
	> {
		/**
		 * The id of the element that takes focus. Defaults to the first `<main>` in `Sidebar.Inset`,
		 * else the inset.
		 */
		target?: string;
		/** The link's text. Defaults to the `skipToContent` message. */
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLAnchorElement | null;
	}

	let {
		target,
		children,
		class: className,
		ref = $bindable(null),
		onclick,
		...rest
	}: Props = $props();

	const root = getSidebarRoot('Sidebar.SkipLink');
	const config = getConfig();

	function find(link: HTMLAnchorElement): HTMLElement | null {
		if (target !== undefined) return link.ownerDocument.getElementById(target);
		const inset = root.insetNode;
		return inset?.querySelector('main') ?? inset;
	}

	function skip(event: MouseEvent & { currentTarget: EventTarget & HTMLAnchorElement }) {
		onclick?.(event);
		if (event.defaultPrevented || event.button !== 0) return;
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		const to = find(event.currentTarget);
		if (!to) return;
		event.preventDefault();
		if (!to.matches(focusableSelector)) {
			// Taken back once focus leaves, so a click in the page does not focus the region later.
			to.tabIndex = -1;
			to.setAttribute('data-sidebar-skip-target', '');
			on(
				to,
				'blur',
				() => {
					to.removeAttribute('tabindex');
					to.removeAttribute('data-sidebar-skip-target');
				},
				{ once: true }
			);
		}
		to.focus();
	}
</script>

<Button
	bind:ref
	{...rest}
	variant="soft"
	size="md"
	href={`#${target ?? root.insetHref}`}
	class={['palta-sidebar-skip-link', className]}
	data-slot="sidebar-skip-link"
	onclick={skip}
>
	{#if children}
		{@render children()}
	{:else}
		{config.messages.skipToContent}
	{/if}
</Button>
