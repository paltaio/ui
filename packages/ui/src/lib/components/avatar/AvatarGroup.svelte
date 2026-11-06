<!--
@component
A row of `Avatar`s, each one overlapping the one before it, with a "+N" chip after them for
`more`. Its size and variant apply to every Avatar inside. Name it with `aria-label`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatCount } from '../../format/count.js';
	import { setAvatarDefaults } from './context.js';
	import type { AvatarSize, AvatarVariant } from './types.js';
	import './avatar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role' | 'children'> {
		/** How many more are not shown, rounded down. No chip renders below 1. */
		more?: number;
		/** Defaults to `md`. */
		size?: AvatarSize;
		/** Defaults to `soft`. */
		variant?: AvatarVariant;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		more,
		size = 'md',
		variant = 'soft',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const count = $derived(Math.floor(more ?? 0));
	const shown = $derived(Number.isFinite(count) && count >= 1);
	const digits = $derived(formatCount(count, config.locale));

	setAvatarDefaults({
		get size() {
			return size;
		},
		get variant() {
			return variant;
		}
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-avatar-group', className]}
	data-slot="avatar-group"
	data-size={size}
	data-variant={variant}
	role="group"
>
	{@render children?.()}
	{#if shown}
		<span
			class="palta-avatar-more"
			data-slot="avatar-group-more"
			data-size={size}
			data-variant={variant}
			role="img"
			aria-label={config.messages.avatarMore.replace('{count}', digits)}
		>
			<span class="palta-avatar-initials" aria-hidden="true">+{digits}</span>
		</span>
	{/if}
</div>
