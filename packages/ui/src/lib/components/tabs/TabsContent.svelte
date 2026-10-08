<!--
@component
The panel of one tab, with `role="tabpanel"`. It is in the DOM while its tab is selected, and
always with `keepMounted`.
-->
<script lang="ts" module>
	/** Elements that Tab stops on. */
	const tabbable = [
		'a[href]',
		'button:not(:disabled)',
		'input:not(:disabled):not([type="hidden"])',
		'select:not(:disabled)',
		'textarea:not(:disabled)',
		'[tabindex]:not([tabindex^="-"])',
		'[contenteditable]:not([contenteditable="false"])'
	].join(', ');
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getTabs } from './tabs.svelte.js';
	import './tabs.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'id' | 'role' | 'hidden' | 'tabindex'
	> {
		/** The `value` of the tab that shows this panel. */
		value: string;
		/**
		 * Keeps the panel in the DOM, hidden, while another tab is selected, so state inside it, such
		 * as a scroll position or a typed value, stays.
		 */
		keepMounted?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		value,
		keepMounted = false,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const root = getTabs('Tabs.Content');
	const selected = $derived(root.value === value);
	/** Whether the panel holds an element that Tab stops on. Read from the DOM as it changes. */
	let holdsTabbable = $state(false);

	function attach(node: HTMLElement) {
		const panel = value;
		const check = () => (holdsTabbable = node.querySelector(tabbable) !== null);
		check();
		const observer = new MutationObserver(check);
		observer.observe(node, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['disabled', 'href', 'tabindex', 'contenteditable', 'type']
		});
		untrack(() => root.panels.add(panel));
		return () => {
			observer.disconnect();
			root.panels.delete(panel);
		};
	}
</script>

{#if selected || keepMounted}
	<div
		bind:this={ref}
		{...rest}
		{@attach attach}
		id={root.contentId(value)}
		role="tabpanel"
		aria-labelledby={root.triggerId(value)}
		tabindex={holdsTabbable ? undefined : 0}
		hidden={!selected}
		class={['palta-tabs-content', className]}
		data-slot="tabs-content"
		data-state={selected ? 'active' : 'inactive'}
	>
		{@render children?.()}
	</div>
{/if}
