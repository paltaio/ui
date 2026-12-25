<!--
@component
The parts of a row, all in `<span>`s: a start icon, status or picture, the title, a second line, the
meta at the end of the title line, an unread mark, and `end` content. It has no focus, fill or
padding of its own, so it goes inside a link, a button, a `Sidebar.Button` or a `Tree.Item` row;
`ListRow` is the row with all of those. The row's name reads the title, the status, the unread
count, the second line and the meta, in that order.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import CountBadge from '../count-badge/CountBadge.svelte';
	import CountDot from '../count-badge/CountDot.svelte';
	import Icon from '../icon/Icon.svelte';
	import { statusIcons } from '../status-badge/icons.js';
	import type { ListRowAnatomy, ListRowLeading } from './types.js';
	import './list-row.css';

	type Props = ListRowAnatomy &
		ListRowLeading &
		Omit<HTMLAttributes<HTMLSpanElement>, keyof ListRowAnatomy | 'class' | 'children'> & {
			class?: ClassValue;
			ref?: HTMLSpanElement | null;
		};

	let {
		title,
		description,
		icon,
		thumbnail,
		status,
		statusLabel,
		meta,
		unread = false,
		end,
		wrap = false,
		size = 'md',
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();

	const start = $derived(icon ?? (status ? statusIcons[status] : undefined));
	const count = $derived(typeof unread === 'number' ? Math.floor(unread) : 0);
	const marked = $derived(unread === true || (Number.isFinite(count) && count >= 1));
	const unreadText = $derived(
		!marked
			? undefined
			: unread === true
				? config.messages.unread
				: config.messages.unreadCount.replace('{count}', formatCount(count, config.locale))
	);

	const lines = $derived(description ? 2 : 1);
	const hasMeta = $derived(!!meta);
	const hasEnd = $derived(!!end);

	const trail = $derived(
		lines === 1
			? {
					meta: hasMeta && !marked && !hasEnd,
					mark: marked && !hasMeta && !hasEnd,
					end: hasEnd && !hasMeta && !marked,
					title: !hasMeta && !marked && !hasEnd,
					description: false
				}
			: {
					meta: hasMeta && !hasEnd,
					mark: marked && !hasEnd,
					end: hasEnd && (!hasMeta || !marked),
					title: !hasMeta && !hasEnd,
					description: !marked && !hasEnd
				}
	);
</script>

{#snippet text(value: string | Snippet)}
	{#if typeof value === 'function'}{@render value()}{:else}{value}{/if}
{/snippet}

<span
	bind:this={ref}
	{...rest}
	class={['palta-list-row-content', className]}
	data-slot="list-row-content"
	data-size={size}
	data-lines={lines === 2 ? '2' : undefined}
	data-thumbnail={thumbnail ? '' : undefined}
	data-unread={marked ? '' : undefined}
	data-wrap={wrap ? '' : undefined}
>
	{#if thumbnail}
		<span class="palta-list-row-thumbnail" data-slot="list-row-thumbnail" aria-hidden="true">
			{@render thumbnail()}
		</span>
	{:else if start}
		<span
			class="palta-list-row-start"
			data-slot="list-row-start"
			data-status={status}
			aria-hidden="true"
		>
			{#if typeof start === 'function'}{@render start()}{:else}<Icon icon={start} />{/if}
		</span>
	{/if}
	<span
		class="palta-list-row-title"
		data-slot="list-row-title"
		data-mask={trail.title ? '' : undefined}>{@render text(title)}</span
	>
	{#if status}
		<span class="palta-list-row-hidden" data-slot="list-row-status">, {statusLabel}</span>
	{/if}
	{#if unreadText}
		<span class="palta-list-row-hidden" data-slot="list-row-unread-text">, {unreadText}</span>
	{/if}
	{#if description}
		<span
			class="palta-list-row-description"
			data-slot="list-row-description"
			data-mask={trail.description ? '' : undefined}>{@render text(description)}</span
		>
	{/if}
	{#if meta}
		<span
			class="palta-list-row-meta"
			data-slot="list-row-meta"
			data-trail={trail.meta ? '' : undefined}>{@render text(meta)}</span
		>
	{/if}
	{#if marked}
		<span
			class="palta-list-row-unread"
			data-slot="list-row-unread"
			data-trail={trail.mark ? '' : undefined}
			aria-hidden="true"
		>
			{#if unread === true}<CountDot />{:else}<CountBadge {count} max={99} />{/if}
		</span>
	{/if}
	{#if end}
		<span
			class="palta-list-row-end"
			data-slot="list-row-end"
			data-trail={trail.end ? '' : undefined}
		>
			{@render end()}
		</span>
	{/if}
</span>
