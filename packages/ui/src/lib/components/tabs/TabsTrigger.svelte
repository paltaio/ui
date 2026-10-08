<!--
@component
Renders a `<button type="button">` with `role="tab"` that selects its panel. With a `child`
snippet it renders nothing itself: spread the snippet's `props` onto a button of your own, such as
a `Button`, and put that element's attributes on it directly.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getTabs, type TriggerHandle } from './tabs.svelte.js';
	import type { TabsTriggerChildProps } from './types.js';
	import './tabs.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'class' | 'children' | 'disabled' | 'value' | 'id' | 'role' | 'tabindex'
	> {
		/** The value this tab selects, the same as the `value` of its `Tabs.Content`. */
		value: string;
		/** Skipped by the arrow keys and not selected by a click, but still shown. */
		disabled?: boolean;
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: TabsTriggerChildProps }]>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		value,
		disabled = false,
		child,
		children,
		class: className,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	const root = getTabs('Tabs.Trigger');
	const attachmentKey = createAttachmentKey();
	const handle: TriggerHandle = {
		get value() {
			return value;
		},
		get disabled() {
			return disabled;
		}
	};

	function attach(node: HTMLElement) {
		ref = node;
		const detach = untrack(() => root.attachTrigger(node, handle));
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const selected = $derived(root.value === value);
	const triggerProps: TabsTriggerChildProps = $derived({
		id: root.triggerId(value),
		role: 'tab',
		'aria-selected': selected ? 'true' : 'false',
		'aria-controls': root.panels.has(value) ? root.contentId(value) : undefined,
		tabindex: root.tabStop === value ? 0 : -1,
		disabled,
		'data-state': selected ? 'active' : 'inactive',
		'data-disabled': disabled ? '' : undefined,
		[attachmentKey]: attach
	});
</script>

{#if child}
	{@render child({ props: triggerProps })}
{:else}
	<button
		{...rest}
		{...triggerProps}
		{type}
		class={['palta-tabs-trigger', className]}
		data-slot="tabs-trigger"
	>
		{@render children?.()}
	</button>
{/if}
