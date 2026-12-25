<!--
@component
A row that names one thing, with the parts of `ListRowContent`: a link with `href`, a button with
`onSelect`, or a plain row with neither. `actions` sit over the end of the row, beside the link or
button and never inside it, and show on hover, on focus in the row, and always on screens without
hover. Renders a `<div>`, or an `<li>` inside a `ListRowList` or with `element="li"`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { rowFocus } from '../../focus/roving.svelte.js';
	import ListRowContent from './ListRowContent.svelte';
	import {
		getListRowList,
		rowSelector,
		setListRowList,
		targetSelector
	} from './list-row.svelte.js';
	import type { ListRowAnatomy, ListRowKind, ListRowLeading } from './types.js';
	import '../../overlay/plain-button.css';
	import './list-row.css';

	interface OwnProps {
		/** The current item: `aria-current` with `current` on a link, `"true"` otherwise. */
		selected?: boolean;
		/** The `aria-current` value of a selected link. */
		current?: 'page' | 'location';
		/**
		 * A link loses its `href` and a button its action. In a `ListRowList` the row still takes
		 * focus. The actions stay usable.
		 */
		disabled?: boolean;
		/** Small ghost `Button`s or a `DropdownMenu` trigger, each named after the row. */
		actions?: Snippet;
		/** Defaults to `'li'` inside a `ListRowList`, else `'div'`. */
		element?: 'div' | 'li';
		class?: ClassValue;
		/** The row element. */
		ref?: HTMLElement | null;
		/** The link or button. */
		targetRef?: HTMLElement | null;
	}

	type Props = ListRowAnatomy &
		ListRowLeading &
		ListRowKind &
		OwnProps &
		Omit<
			HTMLAttributes<HTMLElement>,
			keyof ListRowAnatomy | keyof OwnProps | 'children' | 'onSelect'
		>;

	let {
		title,
		description,
		icon,
		thumbnail,
		status,
		statusLabel,
		meta,
		unread,
		end,
		wrap,
		size = 'md',
		href,
		onSelect,
		selected = false,
		current = 'page',
		disabled = false,
		actions,
		element,
		class: className,
		ref = $bindable(null),
		targetRef = $bindable(null),
		...rest
	}: Props = $props();

	const list = getListRowList();
	// Rows in the actions are not rows of this list.
	setListRowList(undefined);

	const kind = $derived(href !== undefined ? 'link' : onSelect ? 'button' : 'plain');
	const tag = $derived(element ?? (list ? 'li' : 'div'));

	function track(node: HTMLElement) {
		return untrack(() =>
			list ? list.register(node) : rowFocus(node, { row: rowSelector, target: targetSelector })
		);
	}

	// The tab stop follows the selected row, and a new link or button takes the roving tabindex.
	function rove(node: HTMLElement) {
		void selected;
		if (list) untrack(() => list.update(node));
	}

	// Controls in a later `actions` snippet leave the tab order too while focus is outside the row.
	function holdActions(node: HTMLElement) {
		void actions;
		if (list) untrack(() => list.refresh(node));
	}

	if (DEV) {
		$effect(() => {
			if (list && kind === 'plain') {
				const name = typeof title === 'string' ? `"${title}"` : 'A row';
				console.warn(
					`ListRow: ${name} has no href or onSelect; a ListRowList holds rows with a link or a button`
				);
			}
		});
	}

	// Destructured, these props lose their pairing; the checks restore it for ListRowContent.
	const leading: ListRowLeading = $derived(
		thumbnail
			? { thumbnail }
			: status && statusLabel !== undefined
				? { icon, status, statusLabel }
				: { icon }
	);
</script>

{#snippet content()}
	<ListRowContent {title} {description} {meta} {unread} {end} {wrap} {size} {...leading} />
{/snippet}

<svelte:element
	this={tag}
	bind:this={ref}
	{...rest}
	{@attach track}
	class={['palta-list-row', className]}
	data-slot="list-row"
	data-kind={kind}
	data-size={size}
	data-selected={selected ? '' : undefined}
	data-disabled={disabled ? '' : undefined}
	aria-current={kind === 'plain' && selected ? 'true' : undefined}
>
	{#if kind === 'link'}
		<a
			bind:this={targetRef}
			{@attach rove}
			class="palta-list-row-target"
			data-slot="list-row-target"
			href={disabled ? undefined : href}
			role={disabled ? 'link' : undefined}
			aria-disabled={disabled ? 'true' : undefined}
			aria-current={selected ? current : undefined}
			tabindex={!list && disabled ? -1 : undefined}
		>
			{@render content()}
		</a>
	{:else if kind === 'button'}
		<button
			bind:this={targetRef}
			{@attach rove}
			type="button"
			class="palta-plain-button palta-list-row-target"
			data-slot="list-row-target"
			disabled={!list && disabled}
			aria-disabled={list && disabled ? 'true' : undefined}
			aria-current={selected ? 'true' : undefined}
			onclick={() => {
				if (!disabled) onSelect?.();
			}}
		>
			{@render content()}
		</button>
	{:else}
		{@render content()}
	{/if}
	{#if actions}
		<div class="palta-list-row-actions" data-slot="list-row-actions" {@attach holdActions}>
			{@render actions()}
		</div>
	{/if}
</svelte:element>
