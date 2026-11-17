<!--
@component
Renders a `<button type="button">` with `role="tab"` that selects its panel. With a `child`
snippet it renders nothing itself: spread the snippet's `props` onto a button of your own, such as
a `Button`, and put that element's attributes on it directly.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack, type Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { iconClose } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import TabMark, { markKind } from './TabMark.svelte';
	import { getTabs, type TriggerHandle } from './tabs.svelte.js';
	import type { TabsTriggerChildProps } from './types.js';
	import './tab.css';
	import './tabs.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'class' | 'children' | 'disabled' | 'value' | 'id' | 'role' | 'tabindex'
	> {
		/** The value this tab selects, the same as the `value` of its `Tabs.Content`. */
		value: string;
		/** Skipped by the arrow keys and not selected by a click, but still shown. */
		disabled?: boolean;
		/**
		 * Shows a close mark, and lets Delete, Backspace and the middle button request the close
		 * through `onClose` on `Tabs.Root`. Needs `onClose`; has no effect when disabled or in a
		 * `segmented` list.
		 */
		closable?: boolean;
		/** Items in the tab's panel, after the label: "12", or "99+" above `max`. Nothing below 1. */
		count?: number;
		/** The largest count shown. Default 99. */
		max?: number;
		/**
		 * A dot after the label, for something new in the panel. Ignored while a count shows, and on a
		 * disabled tab.
		 */
		dot?: boolean;
		/** Read after the label in place of the number or "New", such as "3 waiting". */
		markLabel?: string;
		/**
		 * Renders the trigger onto an element of your own. Other attributes then go unused. Render
		 * `countMark`, set while a count or a dot shows, after the label inside that element, and
		 * `closeMark`, set while the tab is closable, after it.
		 */
		child?: Snippet<
			[
				{
					props: TabsTriggerChildProps;
					countMark: Snippet | undefined;
					closeMark: Snippet | undefined;
				}
			]
		>;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		value,
		disabled = false,
		closable = false,
		count,
		max,
		dot = false,
		markLabel,
		child,
		children,
		class: className,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	const root = getTabs('Tabs.Trigger');
	const attachmentKey = createAttachmentKey();
	const closes = $derived(closable && root.closes && root.variant !== 'segmented' && !disabled);
	const marked = $derived(markKind(count, dot, disabled) !== null);
	const handle: TriggerHandle = {
		get value() {
			return value;
		},
		get disabled() {
			return disabled;
		},
		get closable() {
			return closes;
		},
		get labelId() {
			return closes && !child ? `${root.triggerId(value)}-label` : undefined;
		}
	};

	if (DEV) {
		$effect(() => {
			if (!closable) return;
			if (!root.closes) root.warn('Tabs.Trigger: closable needs onClose on Tabs.Root');
			else if (root.variant === 'segmented') {
				root.warn('Tabs.Trigger: closable has no effect in a segmented list');
			}
		});
	}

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
		'data-closable': closes ? '' : undefined,
		'aria-keyshortcuts': closes ? 'Delete' : undefined,
		'aria-actions': closes && selected && root.selectedCloses ? root.closeButtonId : undefined,
		[attachmentKey]: attach
	});
</script>

{#snippet countMark()}
	<TabMark {count} {max} {dot} {disabled} label={markLabel} prefix="tabs" />
{/snippet}

{#snippet mark()}
	<span class="palta-tabs-close" data-slot="tabs-close" aria-hidden="true">
		<Icon icon={iconClose} />
	</span>
{/snippet}

{#if child}
	{@render child({
		props: triggerProps,
		countMark: marked ? countMark : undefined,
		closeMark: closes ? mark : undefined
	})}
{:else}
	<button
		{...rest}
		{...triggerProps}
		{type}
		class={[
			'palta-tabs-trigger',
			'palta-tab',
			root.variant === 'line' && 'palta-line-tab',
			className
		]}
		data-slot="tabs-trigger"
	>
		{#if closes}
			<span class="palta-tabs-label" data-slot="tabs-label" id={handle.labelId}
				>{@render children?.()}</span
			>{@render countMark()}{@render mark()}
		{:else}
			{@render children?.()}{@render countMark()}
		{/if}
	</button>
{/if}
