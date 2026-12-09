<!--
@component
The sidebar itself: a `<nav>` beside the page that collapses to its icons, or below the breakpoint
a sheet that slides in from the start edge, as a `Dialog.Content`. Holds `Sidebar.Header`,
`Sidebar.Content`, and `Sidebar.Footer`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { getConfig } from '../../config/context.js';
	import * as Dialog from '../dialog/index.js';
	import SidebarShortcut from './SidebarShortcut.svelte';
	import { getSidebarRoot } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'id'> {
		/** Names the navigation landmark and the sheet. Defaults to the `sidebar` message. */
		label?: string;
		/**
		 * Milliseconds the width animates when the panel expands or collapses, and the sheet slides.
		 * Defaults to the panel duration. Reduced motion still makes it 0.
		 */
		duration?: number;
		/** CSS easing function of the same animations. Defaults to the standard easing. */
		easing?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let {
		label,
		duration,
		easing,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getSidebarRoot('Sidebar.Panel');
	const config = getConfig();
	const name = $derived(label ?? config.messages.sidebar);
	let sheet: HTMLDialogElement | null = $state(null);

	/** A link followed from the sheet closes it. A link that opens elsewhere keeps it open. */
	function closeOnNavigate(node: HTMLElement) {
		return on(node, 'click', (event) => {
			if (!root.sheet || event.defaultPrevented || event.button !== 0) return;
			if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
			const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
			if (!(link instanceof HTMLAnchorElement) || !node.contains(link)) return;
			if (link.target !== '' && link.target !== '_self') return;
			if (link.hasAttribute('download')) return;
			root.setSheetOpen(false);
		});
	}

	function attach(node: HTMLElement) {
		root.panelMounted = true;
		const stop = closeOnNavigate(node);
		return () => {
			stop();
			root.panelMounted = false;
		};
	}
</script>

{#snippet panel()}
	<nav
		bind:this={ref}
		{...rest}
		{@attach attach}
		id={root.panelId}
		aria-label={name}
		class={['palta-sidebar-panel', root.collapsed && 'palta-sidebar-collapsed', className]}
		data-slot="sidebar-panel"
		data-state={root.collapsed ? 'collapsed' : 'expanded'}
		data-sheet={root.sheet ? '' : undefined}
		style:--palta-sidebar-duration={duration === undefined ? undefined : `${duration}ms`}
		style:--palta-sidebar-easing={easing}
	>
		{@render children?.()}
	</nav>
{/snippet}

{#if root.sheet}
	<Dialog.Root bind:open={() => root.sheetOpen, (value) => root.setSheetOpen(value)}>
		<Dialog.Content
			bind:ref={sheet}
			side="start"
			aria-label={name}
			class="palta-sidebar-sheet"
			{duration}
			{easing}
		>
			{@render panel()}
		</Dialog.Content>
	</Dialog.Root>
	{#if root.shortcut !== false}
		<!-- The sheet is a modal dialog, which keeps out the root's scope; the shortcut closes it. -->
		<SidebarShortcut
			element={sheet}
			shortcut={root.shortcut}
			activation="focus"
			onPress={() => root.setSheetOpen(false)}
		/>
	{/if}
{:else}
	{@render panel()}
{/if}
