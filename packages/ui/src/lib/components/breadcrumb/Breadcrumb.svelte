<!--
@component
A one-line trail of where the reader is, in a `<nav>`: every item but the last is a way back up,
and the last is the current one. Past `maxItems` the middle items go in a menu, and in a trail
narrower than 30rem a menu holds every ancestor but the parent. With `end="parent"` the current
item is hidden from view and kept for assistive tech. Renders nothing without items, or with one
item that ends at its parent.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import { iconChevron, iconMore, iconSlash } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import Icon from '../icon/Icon.svelte';
	import { statusIcons } from '../status-badge/icons.js';
	import * as Tooltip from '../tooltip/index.js';
	import { getBreadcrumbEnd } from './context.js';
	import type { BreadcrumbEnd, BreadcrumbItem, BreadcrumbVariant } from './types.js';
	import '../../overlay/plain-button.css';
	import './breadcrumb.css';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'> {
		/** Ordered from the top of the trail; the last item is the current one. */
		items: readonly BreadcrumbItem[];
		/** The landmark's name. Defaults to the `breadcrumb` message. `aria-labelledby` replaces it. */
		label?: string;
		/** The `aria-current` value of the last item. */
		current?: 'page' | 'location';
		/**
		 * How many slots the trail shows at most, the menu trigger counting as one. Values under 4
		 * count as 4. `Infinity` keeps every item inline.
		 */
		maxItems?: number;
		/** A tooltip with the full text on every link and button item. */
		tooltips?: boolean;
		/** `well` draws the crumbs in a tinted well with the current one filled. */
		variant?: BreadcrumbVariant;
		/**
		 * `parent` hides the current item from view and keeps it for assistive tech. Defaults to the
		 * value set by a containing component, such as `PageHeader` for its `context`, or `current`.
		 */
		end?: BreadcrumbEnd;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		items,
		label,
		current = 'page',
		maxItems = 4,
		tooltips = true,
		variant = 'plain',
		end,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const inheritedEnd = getBreadcrumbEnd();
	const ending = $derived(end ?? inheritedEnd);

	const count = $derived(items.length);
	const max = $derived(Math.max(4, Math.floor(maxItems)));
	/** Index of the first item after the count menu; 1 when there is no count menu. */
	const tailStart = $derived(count > max ? count - max + 2 : 1);
	const countMenu = $derived(count > max ? items.slice(1, tailStart) : []);
	const narrowMenu = $derived(count >= 4 ? items.slice(0, count - 2) : []);
	/** The items rendered in the list, with their index in `items`. */
	const inline = $derived(
		items
			.map((item, position) => ({ item, position }))
			.filter(({ position }) => position === 0 || position >= tailStart)
	);

	const moreLabel = (size: number) =>
		config.messages.breadcrumbMore.replace('{count}', formatCount(size, config.locale));

	/** The item's name with its state in words. */
	const fullName = (item: BreadcrumbItem) =>
		item.status ? `${item.label}, ${item.statusLabel}` : item.label;

	const separatorIcon = $derived(variant === 'well' ? iconChevron : iconSlash);

	const iconOf = (item: BreadcrumbItem) =>
		item.icon ?? (item.status ? statusIcons[item.status] : undefined);
</script>

{#snippet content(item: BreadcrumbItem)}
	{const icon = $derived(iconOf(item))}
	{#if icon}
		<span
			class="palta-breadcrumb-icon"
			data-slot="breadcrumb-icon"
			data-status={item.status}
			aria-hidden="true"
		>
			<Icon {icon} />
		</span>
	{/if}
	<span class="palta-breadcrumb-label" data-slot="breadcrumb-label">{item.label}</span>
	{#if item.status}
		<span class="palta-breadcrumb-status" data-slot="breadcrumb-status">, {item.statusLabel}</span>
	{/if}
{/snippet}

{#snippet crumb(item: BreadcrumbItem, last: boolean)}
	{#if last}
		<span class="palta-breadcrumb-crumb" data-slot="breadcrumb-current" aria-current={current}>
			{@render content(item)}
		</span>
	{:else if item.href !== undefined || item.onSelect}
		<!-- With a status, the hidden text's box would put a space before its comma in the name. -->
		{const name = $derived(item.status ? fullName(item) : undefined)}
		<Tooltip.Root disabled={!tooltips}>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					{#if item.href !== undefined}
						<a
							{...props}
							href={item.href}
							class="palta-breadcrumb-crumb"
							data-slot="breadcrumb-link"
							aria-label={name}
						>
							{@render content(item)}
						</a>
					{:else}
						<button
							{...props}
							type="button"
							class={['palta-plain-button', 'palta-breadcrumb-crumb']}
							data-slot="breadcrumb-button"
							aria-label={name}
							onclick={() => item.onSelect?.()}
						>
							{@render content(item)}
						</button>
					{/if}
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>{fullName(item)}</Tooltip.Content>
		</Tooltip.Root>
	{:else}
		<span class="palta-breadcrumb-crumb" data-slot="breadcrumb-text">
			{@render content(item)}
		</span>
	{/if}
{/snippet}

{#snippet more(kind: 'count' | 'narrow', menuItems: readonly BreadcrumbItem[])}
	<li class="palta-breadcrumb-more" data-slot="breadcrumb-more" data-more={kind}>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="sm"
						icon={iconMore}
						class="palta-breadcrumb-trigger"
						aria-label={moreLabel(menuItems.length)}
					/>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content>
				{#each menuItems as item (item.id)}
					<DropdownMenu.Item
						href={item.href}
						onSelect={item.onSelect && (() => item.onSelect?.())}
						disabled={item.href === undefined && !item.onSelect}
						icon={iconOf(item)}
						class="palta-breadcrumb-menu-item"
						data-status={item.status}
						aria-label={item.status ? fullName(item) : undefined}
					>
						{item.label}{#if item.status}<span
								class="palta-breadcrumb-status"
								data-slot="breadcrumb-status">, {item.statusLabel}</span
							>{/if}
					</DropdownMenu.Item>
				{/each}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
		<span
			class="palta-breadcrumb-more-separator"
			data-slot="breadcrumb-more-separator"
			aria-hidden="true"
		>
			<Icon icon={separatorIcon} />
		</span>
	</li>
{/snippet}

{#if count > (ending === 'parent' ? 1 : 0)}
	<nav
		bind:this={ref}
		{...rest}
		class={['palta-breadcrumb', className]}
		data-slot="breadcrumb"
		data-variant={variant}
		data-end={ending === 'parent' ? 'parent' : undefined}
		aria-label={rest['aria-labelledby'] ? undefined : (label ?? config.messages.breadcrumb)}
	>
		<ol class="palta-breadcrumb-list" data-slot="breadcrumb-list">
			{#if narrowMenu.length > 0}
				{@render more('narrow', narrowMenu)}
			{/if}
			{#each inline as { item, position } (item.id)}
				{const last = $derived(position === count - 1)}
				<li
					class="palta-breadcrumb-item"
					data-slot="breadcrumb-item"
					data-current={last ? '' : undefined}
					data-narrow={count >= 4 && position < count - 2 ? 'hide' : undefined}
				>
					{@render crumb(item, last)}
					{#if !last}
						<span
							class="palta-breadcrumb-separator"
							data-slot="breadcrumb-separator"
							aria-hidden="true"
						>
							<Icon icon={separatorIcon} />
						</span>
					{/if}
				</li>
				{#if position === 0 && countMenu.length > 0}
					{@render more('count', countMenu)}
				{/if}
			{/each}
		</ol>
	</nav>
{/if}
