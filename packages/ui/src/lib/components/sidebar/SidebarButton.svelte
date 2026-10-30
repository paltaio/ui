<!--
@component
The row: an `<a>` when `href` is set, else a `<button type="button">`, with an icon, the children as
its label, and an optional `badge` at the end. While the panel is collapsed it shows the icon only,
with the `indicator` on its corner, keeps the label and badge as its accessible name, and shows
the label in a tooltip.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import type { IconData } from '../../icons/types.js';
	import CountAnchor from '../count-badge/CountAnchor.svelte';
	import Icon from '../icon/Icon.svelte';
	import * as Tooltip from '../tooltip/index.js';
	import { getSidebarMenu, getSidebarRoot } from './sidebar.svelte.js';
	import type { SidebarButtonChildProps } from './types.js';
	import './sidebar.css';

	interface BaseProps {
		/** Icon data, or a snippet for a mark of your own such as an avatar. */
		icon?: IconData | Snippet;
		/** The current page or item: `aria-current="page"` on a link, and `data-active`. */
		active?: boolean;
		/**
		 * A disabled link loses its `href`. In a `Sidebar.Menu` the row still takes focus, and a button
		 * gets `aria-disabled` and drops its clicks.
		 */
		disabled?: boolean;
		/** Text at the end of the row: a count, a time, or a `StatusBadge`. */
		badge?: Snippet;
		/**
		 * A `CountBadge` or `CountDot` on the corner of the icon, shown while the panel is collapsed.
		 * Needs an `icon`. Hidden from assistive technology: say the count in `badge` or the label.
		 */
		indicator?: Snippet;
		/** Tooltip text while the panel is collapsed. Defaults to the children. */
		tooltip?: string;
		/**
		 * Renders the row onto an element of your own: spread `props` onto it and render `content`
		 * inside it. Other attributes then go unused.
		 */
		child?: Snippet<[{ props: SidebarButtonChildProps; content: Snippet }]>;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	interface ButtonElementProps extends BaseProps, Omit<HTMLButtonAttributes, keyof BaseProps> {
		href?: undefined;
	}

	interface LinkElementProps
		extends BaseProps, Omit<HTMLAnchorAttributes, keyof BaseProps | 'href' | 'type'> {
		href: string;
	}

	type PropKeys = keyof ButtonElementProps | keyof LinkElementProps;

	/**
	 * Both branches map over the same keys, so `keyof` of the union is one key set. With two
	 * different key sets that each hold a `data-${string}` index signature, TypeScript expands
	 * their intersection past its union size limit (TS2590).
	 */
	type Branch<T> = { [K in PropKeys]?: K extends keyof T ? T[K] : undefined };

	type Props = Branch<ButtonElementProps> | (Branch<LinkElementProps> & { href: string });

	let {
		icon,
		active = false,
		disabled = false,
		badge,
		indicator,
		tooltip,
		// Renamed: inside `Tooltip.Trigger`, `child` names the snippet passed to it.
		child: ownChild,
		class: className,
		children,
		ref = $bindable(null),
		type = 'button',
		...rest
	}: Props = $props();

	const root = getSidebarRoot('Sidebar.Button');
	const menu = getSidebarMenu();
	const config = getConfig();
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
		// A new link or button takes the menu's roving tabindex.
		if (menu) untrack(() => menu.update(node));
		return () => {
			if (ref === node) ref = null;
		};
	}

	const own = $derived({
		class: ['palta-sidebar-button', className],
		'data-slot': 'sidebar-button' as const,
		'data-active': active ? ('' as const) : undefined,
		'data-disabled': disabled ? ('' as const) : undefined,
		'aria-current': active && (rest.href !== undefined || ownChild) ? ('page' as const) : undefined,
		[attachmentKey]: attach
	});

	// The tab stop follows the active row while no row in the menu had focus.
	$effect(() => {
		void active;
		if (menu) untrack(() => menu.update());
	});

	/** A disabled button in a menu stays focusable, so it drops its clicks and their default itself. */
	const dropClicks = $derived(
		menu && disabled ? { onclick: (event: MouseEvent) => event.preventDefault() } : {}
	);
</script>

{#snippet glyph()}
	{#if typeof icon === 'function'}
		{@render icon()}
	{:else if icon}
		<Icon {icon} />
	{/if}
{/snippet}

{#snippet content()}
	{#if indicator && icon}
		<CountAnchor mark={indicator} aria-hidden="true">{@render glyph()}</CountAnchor>
	{:else}
		{@render glyph()}
	{/if}
	<span class="palta-sidebar-label">{@render children?.()}</span>
	{#if badge}
		<span class="palta-sidebar-badge" data-slot="sidebar-badge">{@render badge()}</span>
	{/if}
{/snippet}

<Tooltip.Root disabled={!root.collapsed}>
	<Tooltip.Trigger aria-describedby={rest['aria-describedby']}>
		{#snippet child({ props: tip })}
			{#if ownChild}
				{@render ownChild({ props: { ...tip, ...own }, content })}
			{:else if rest.href !== undefined}
				<a
					{...rest}
					{...tip}
					{...own}
					href={disabled ? undefined : rest.href}
					role={disabled ? 'link' : undefined}
					aria-disabled={disabled ? 'true' : undefined}
					tabindex={menu ? undefined : disabled ? -1 : rest.tabindex}
				>
					{@render content()}
				</a>
			{:else}
				<button
					{...rest}
					{...tip}
					{...own}
					{...dropClicks}
					{type}
					disabled={!menu && disabled}
					aria-disabled={menu && disabled ? 'true' : undefined}
				>
					{@render content()}
				</button>
			{/if}
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Content side={config.dir === 'rtl' ? 'left' : 'right'}>
		{#if tooltip}
			{tooltip}
		{:else}
			{@render children?.()}
		{/if}
	</Tooltip.Content>
</Tooltip.Root>
