<!--
@component
The row: an `<a>` when `href` is set, else a `<button type="button">`, with an icon, the children as
its label, and an optional `badge` at the end. While the panel is collapsed it shows the icon only,
keeps the label as its accessible name, and shows the label in a tooltip.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import * as Tooltip from '../tooltip/index.js';
	import { getSidebarRoot } from './sidebar.svelte.js';
	import type { SidebarButtonChildProps } from './types.js';
	import './sidebar.css';

	interface BaseProps {
		/** Icon data, or a snippet for a mark of your own such as an avatar. */
		icon?: IconData | Snippet;
		/** The current page or item: `aria-current="page"` on a link, and `data-active`. */
		active?: boolean;
		disabled?: boolean;
		/** Text at the end of the row: a count, a time, or a `StatusBadge`. */
		badge?: Snippet;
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
	const config = getConfig();
	const attachmentKey = createAttachmentKey();

	function attach(node: HTMLElement) {
		ref = node;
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
</script>

{#snippet content()}
	{#if typeof icon === 'function'}
		{@render icon()}
	{:else if icon}
		<Icon {icon} />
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
					tabindex={disabled ? -1 : rest.tabindex}
				>
					{@render content()}
				</a>
			{:else}
				<button {...rest} {...tip} {...own} {type} {disabled}>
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
