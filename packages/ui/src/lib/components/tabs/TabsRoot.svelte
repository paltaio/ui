<!--
@component
Holds the selected tab and connects the `Tabs.List`, its `Tabs.Trigger`s, and the `Tabs.Content`
panels. Renders a `<div>`.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { setTabs, TabsState } from './tabs.svelte.js';
	import type { TabsActivation, TabsOrientation } from './types.js';
	import './tabs.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Bindable. The `value` of the selected tab. */
		value: string;
		/** Called when a click, a key, or closing the selected tab selects another tab. */
		onValueChange?: (value: string) => void;
		/**
		 * Called with the value of a closable tab that Delete, Backspace, its close mark, the middle
		 * button or the close button for screen readers asks to close. Remove the tab to close it.
		 * When the selected tab leaves, the next enabled tab is selected, or the previous one when no
		 * enabled tab follows; set `value` here to select another.
		 */
		onClose?: (value: string) => void;
		/** The arrow keys that move between tabs, and whether the list sits above or beside the panels. */
		orientation?: TabsOrientation;
		/** Whether the arrow keys select the tab they move to, or only focus it. */
		activation?: TabsActivation;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable(),
		onValueChange,
		onClose,
		orientation = 'horizontal',
		activation = 'automatic',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const root = new TabsState(`palta-tabs-${uid}`, {
		get value() {
			return value;
		},
		setValue(next) {
			value = next;
			onValueChange?.(next);
		},
		get orientation() {
			return orientation;
		},
		get activation() {
			return activation;
		},
		get onClose() {
			return onClose;
		}
	});
	setTabs(root);

	// After a closed tab leaves, focus moves once the DOM has updated, so it can tell whether the
	// app moved focus elsewhere.
	$effect(() => {
		const closed = root.closed;
		if (closed) untrack(() => root.settle(closed));
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-tabs', className]}
	data-slot="tabs"
	data-orientation={orientation}
>
	{@render children?.()}
</div>
