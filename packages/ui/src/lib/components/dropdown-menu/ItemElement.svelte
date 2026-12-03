<!--
@component
The element behind every menu item: a `<div>`, or an `<a>` when `href` is set and the item is
enabled, with an icon or a check indicator, the label, a shortcut, and a chevron for a submenu
trigger. The attributes only a link takes go on the `<a>` alone.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';
	import type { Attachment } from 'svelte/attachments';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { iconCheck, iconChevron } from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import { hotkeyKeys } from '../../keys/hotkeys.svelte.js';
	import Kbd from '../kbd/Kbd.svelte';
	import type { AnchorOnly } from './types.js';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class' | 'role'>, AnchorOnly {
		role: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
		part: string;
		attach: Attachment<HTMLElement>;
		href?: string;
		disabled: boolean;
		variant?: 'default' | 'danger';
		icon?: IconData;
		/**
		 * Key names shown at the end, each as a `Kbd`; or a hotkey definition, whose keys in force
		 * show and go to `aria-keyshortcuts`.
		 */
		shortcut?: string | readonly string[] | HotkeyDefinition;
		/** The mark before the label of a checkbox or radio item. */
		indicator?: 'checkbox' | 'radio';
		checked?: boolean;
		/** Ends the item in a chevron, for a submenu trigger. */
		chevron?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let {
		role,
		part,
		attach,
		href,
		disabled,
		variant = 'default',
		icon,
		shortcut,
		indicator,
		checked = false,
		chevron = false,
		class: className,
		children,
		ref = $bindable(null),
		download,
		hreflang,
		media,
		ping,
		referrerpolicy,
		rel,
		target,
		type,
		...rest
	}: Props = $props();

	const definition = $derived(typeof shortcut === 'object' && 'id' in shortcut ? shortcut : null);
	const keys: readonly string[] = $derived(
		typeof shortcut === 'string' ? [shortcut] : Array.isArray(shortcut) ? shortcut : []
	);
	const hotkey = hotkeyKeys(() => definition);
	const own = $derived({
		...(definition && { 'aria-keyshortcuts': hotkey.keyshortcuts }),
		role,
		tabindex: -1,
		class: ['palta-list-item', 'palta-dropdown-menu-item', className],
		'data-slot': part,
		'data-variant': variant,
		'data-disabled': disabled ? '' : undefined,
		'aria-disabled': disabled ? ('true' as const) : undefined
	});
</script>

{#snippet content()}
	{#if indicator}
		<span
			class="palta-list-indicator"
			data-slot="dropdown-menu-indicator"
			data-indicator={indicator}
		>
			{#if checked && indicator === 'checkbox'}
				<Icon icon={iconCheck} />
			{/if}
		</span>
	{:else if icon}
		<Icon {icon} />
	{/if}
	<span class="palta-list-item-label" data-slot="dropdown-menu-item-label">
		{@render children?.()}
	</span>
	{#if definition && hotkey.keys}
		<span
			class="palta-dropdown-menu-shortcut"
			data-slot="dropdown-menu-shortcut"
			aria-hidden="true"
		>
			<Kbd hotkey={definition} />
		</span>
	{:else if keys.length > 0}
		<!-- Visible only: put aria-keyshortcuts on the item for a shortcut that works. -->
		<span
			class="palta-dropdown-menu-shortcut"
			data-slot="dropdown-menu-shortcut"
			aria-hidden="true"
		>
			{#each keys as key, index (index)}
				<Kbd>{key}</Kbd>
			{/each}
		</span>
	{/if}
	{#if chevron}
		<Icon icon={iconChevron} class="palta-dropdown-menu-chevron" />
	{/if}
{/snippet}

{#if href !== undefined && !disabled}
	<a
		bind:this={ref}
		{...rest}
		{download}
		{hreflang}
		{media}
		{ping}
		{referrerpolicy}
		{rel}
		{target}
		{type}
		{...own}
		{href}
		{@attach attach}
	>
		{@render content()}
	</a>
{:else}
	<div bind:this={ref} {...rest} {...own} {@attach attach}>
		{@render content()}
	</div>
{/if}
