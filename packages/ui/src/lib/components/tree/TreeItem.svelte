<!--
@component
One row of the tree, with `role="treeitem"`, and the items nested under it. Renders the `row`
snippet, else `children`, else `label` as the row, and the `items` snippet as the nested items,
with the `empty` or `error` snippet as a message row in their place.
Nest by rendering `Tree.Item`s in `items`; for data of any depth, render them from a snippet that
renders itself for each child.
-->
<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { iconDown } from '../../icons/index.js';
	import { milliseconds } from '../../motion/time.js';
	import * as Collapsible from '../collapsible/index.js';
	import Icon from '../icon/Icon.svelte';
	import Spinner from '../spinner/Spinner.svelte';
	import { getTree, getTreeParent, setTreeParent, TreeItemState } from './tree.svelte.js';
	import './tree.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'children' | 'role' | 'tabindex' | 'aria-label' | 'aria-labelledby'
	> {
		/** Unique in the tree. */
		value: string;
		/** The accessible name, and the text typeahead matches. Defaults to the text of the row. */
		label?: string;
		/** Focusable, but not selected by a click or a key. */
		disabled?: boolean;
		/** Makes the row a parent before its children render, so opening it can load them. */
		hasChildren?: boolean;
		/** Shows a spinner in place of the chevron, and hides the children. */
		loading?: boolean;
		/** The row content, such as an icon, the label, and trailing badges or actions. */
		row?: Snippet;
		/** The text of a plain row, used when there is no `row`. */
		children?: Snippet;
		/** The nested `Tree.Item`s. */
		items?: Snippet;
		/** A message under the open row while it has no children and is not loading. */
		empty?: Snippet;
		/** A message under the open row, such as a failed load with a retry button. */
		error?: Snippet;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		value,
		label,
		disabled = false,
		hasChildren = false,
		loading = false,
		row,
		children,
		items,
		empty,
		error,
		class: className,
		ref = $bindable(null),
		'aria-describedby': describedBy,
		...rest
	}: Props = $props();

	const uid = $props.id();
	const contentId = `palta-tree-${uid}`;
	const messageId = `palta-tree-message-${uid}`;
	const tree = getTree('Tree.Item');
	const item = new TreeItemState(tree, getTreeParent(), {
		get value() {
			return value;
		},
		get label() {
			return label;
		},
		get disabled() {
			return disabled;
		},
		get hasChildren() {
			return hasChildren;
		},
		get loading() {
			return loading;
		},
		get empty() {
			return empty !== undefined;
		},
		get error() {
			return error !== undefined;
		}
	});
	setTreeParent(item);

	const selected = $derived(tree.selected === value);

	/** The `empty` or `error` message under the row, in place of the children. */
	const message = $derived(
		item.busy ? undefined : (error ?? (!hasChildren && item.items.length === 0 ? empty : undefined))
	);

	let group: HTMLDivElement | undefined = $state();
	let messageRow: HTMLDivElement | undefined = $state();
	/** The height and fade animations of the content that arrives after loading. */
	let growth: Animation[] = [];
	let frame = 0;
	/** Watches the element around the group while its open animation clips the group. */
	let clip: MutationObserver | undefined;

	function settle() {
		cancelAnimationFrame(frame);
		clip?.disconnect();
		clip = undefined;
		for (const animation of growth) animation.cancel();
		growth = [];
	}

	/**
	 * Grows the group from closed to its height with the content that arrived, clipped, as the
	 * content fades in. While the open animation around the group still clips it, the content stays
	 * hidden and grows once that animation ends. The element around the group changes when it ends,
	 * and the check runs right after that change, before the next frame, so the content never shows
	 * at its full height first.
	 * Closing the parent stops it on the next frame, after the close has measured the open height.
	 */
	function grow() {
		const node = group;
		const treeitem = ref;
		const around = node?.parentElement;
		settle();
		if (!node || !treeitem || !around || item.busy || !item.expanded) return;
		const style = getComputedStyle(node);
		const duration = milliseconds(style.getPropertyValue('--palta-tree-grow'));
		if (!(duration > 0)) return;
		const timing = { duration, easing: style.getPropertyValue('--palta-ease-standard').trim() };
		const start = () => {
			if (!item.expanded) return settle();
			const box = node.getBoundingClientRect();
			if (box.bottom - treeitem.getBoundingClientRect().bottom > 0.5) return;
			if (box.height === 0) return settle();
			clip?.disconnect();
			clip = undefined;
			growth = [
				node.animate(
					{ height: ['0px', `${box.height}px`], overflow: ['hidden', 'hidden'] },
					timing
				),
				node.animate({ opacity: [0, 1] }, timing)
			];
		};
		const step = () => {
			if (!item.expanded) return settle();
			if (growth[0]?.playState === 'finished') {
				growth = [];
				return;
			}
			frame = requestAnimationFrame(step);
		};
		clip = new MutationObserver(start);
		clip.observe(around, { attributes: true });
		start();
		step();
	}

	// Content that arrives in an open row after loading grows in once the update renders it.
	let waiting = false;
	$effect.pre(() => {
		const busy = item.busy;
		if (busy) settle();
		else if (waiting && untrack(() => item.expanded)) tick().then(grow);
		waiting = busy;
	});

	// A control in the message, such as a retry button, that goes away with focus on it hands the
	// focus to the row.
	$effect.pre(() => {
		void message;
		const node = untrack(() => messageRow);
		if (!node?.contains(document.activeElement)) return;
		tick().then(() => {
			if (!node.contains(document.activeElement)) ref?.focus({ preventScroll: true });
		});
	});

	// Stops a growth in progress when the item unmounts.
	$effect(() => settle);
</script>

<div
	bind:this={ref}
	{...rest}
	{@attach item.attach}
	role="treeitem"
	aria-label={label}
	aria-labelledby={label === undefined ? contentId : undefined}
	aria-level={item.level}
	aria-setsize={item.setsize || undefined}
	aria-posinset={item.posinset || undefined}
	aria-expanded={item.branch ? (item.expanded ? 'true' : 'false') : undefined}
	aria-selected={selected ? 'true' : disabled ? undefined : 'false'}
	aria-disabled={disabled ? 'true' : undefined}
	aria-busy={item.busy ? 'true' : undefined}
	aria-describedby={[describedBy, message && messageId].filter(Boolean).join(' ') || undefined}
	tabindex={tree.tabStop === item ? 0 : -1}
	class={['palta-tree-item', className]}
	data-slot="tree-item"
	data-state={item.branch ? (item.expanded ? 'open' : 'closed') : undefined}
	data-disabled={disabled ? '' : undefined}
	style:--palta-tree-depth={item.level - 1}
>
	<div class="palta-tree-row" data-slot="tree-row">
		<span class="palta-tree-chevron" data-slot="tree-chevron">
			{#if item.busy}
				<Spinner />
			{:else if item.branch}
				<Icon icon={iconDown} />
			{/if}
		</span>
		<span
			{@attach item.holdControls}
			id={contentId}
			class="palta-tree-content"
			data-slot="tree-content"
		>
			{#if row}
				{@render row()}
			{:else}
				<span class="palta-tree-label">
					{#if children}{@render children()}{:else}{label}{/if}
				</span>
			{/if}
		</span>
	</div>
	{#if items || hasChildren || loading || empty || error}
		<Collapsible.Root open={item.expanded} onOpenChange={(open) => tree.setOpen(item, open)}>
			<Collapsible.Content class="palta-tree-collapse">
				<div bind:this={group} role="group" class="palta-tree-group" data-slot="tree-group">
					{#if !loading}
						{@render items?.()}
					{/if}
					{#if message}
						<div
							bind:this={messageRow}
							{@attach item.holdControls}
							id={messageId}
							role="status"
							class="palta-tree-message"
							data-slot={message === error ? 'tree-error' : 'tree-empty'}
						>
							{@render message()}
						</div>
					{/if}
				</div>
			</Collapsible.Content>
		</Collapsible.Root>
	{/if}
</div>
