<!--
@component
A `Button` that stays pressed or not, with `aria-pressed`. A click, Space, or Enter switches it.
With `icon` and no children it is square and needs an `aria-label`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes, MouseEventHandler } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import Button from '../button/Button.svelte';
	import type { ButtonSize } from '../button/context.js';
	import './toggle.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'type' | 'disabled' | 'aria-pressed' | 'class' | 'children'
	> {
		/** Bindable. */
		pressed?: boolean;
		/** Called when the user switches it. */
		onPressedChange?: (pressed: boolean) => void;
		/** Defaults to `soft`. */
		variant?: 'soft' | 'ghost';
		/** Defaults to `md`. */
		size?: ButtonSize;
		/** Shown before the children. */
		icon?: IconData;
		disabled?: boolean;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLButtonElement | null;
	}

	let {
		pressed = $bindable(false),
		onPressedChange,
		variant = 'soft',
		size,
		icon,
		disabled = false,
		class: className,
		children,
		ref = $bindable(null),
		onclick,
		...rest
	}: Props = $props();
</script>

<Button
	bind:ref
	{...rest}
	{variant}
	{size}
	{icon}
	{disabled}
	{children}
	class={['palta-toggle', className]}
	data-slot="toggle"
	aria-pressed={pressed ? 'true' : 'false'}
	onclick={(event: Parameters<MouseEventHandler<HTMLButtonElement>>[0]) => {
		onclick?.(event);
		if (event.defaultPrevented) return;
		pressed = !pressed;
		onPressedChange?.(pressed);
	}}
/>
