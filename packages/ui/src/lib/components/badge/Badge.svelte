<!--
@component
A short label or count, or a link when `href` is set. `tone` picks the status color; color alone
does not carry meaning, so pair a status tone with text that names the state, or use
`StatusBadge`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAnchorAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import Icon from '../icon/Icon.svelte';
	import type { BadgeTone } from './types.js';
	import './badge.css';

	interface Props extends Omit<HTMLAnchorAttributes, 'class'> {
		tone?: BadgeTone;
		/** `outline` swaps the fill for an edge; `ghost` has neither. */
		variant?: 'soft' | 'outline' | 'ghost';
		/** Shown before the children, decorative. */
		icon?: IconData;
		/** Shown after the children, decorative. */
		iconEnd?: IconData;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let {
		tone = 'neutral',
		variant = 'soft',
		icon,
		iconEnd,
		href,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();
</script>

<svelte:element
	this={href === undefined ? 'span' : 'a'}
	bind:this={ref}
	{...rest}
	{href}
	class={['palta-badge', className]}
	data-slot="badge"
	data-tone={tone}
	data-variant={variant}
	data-icon={icon ? '' : undefined}
	data-icon-end={iconEnd ? '' : undefined}
>
	{#if icon}
		<Icon {icon} />
	{/if}
	{@render children?.()}
	{#if iconEnd}
		<Icon icon={iconEnd} />
	{/if}
</svelte:element>
