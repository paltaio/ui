<!--
@component
Joins `Button` children into one control with `role="group"`. The group draws the fill, outline and
shadow; its buttons take `variant` and `size` from it. Give it an `aria-label` naming what the
buttons act on.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { setButtonDefaults, type ButtonSize, type ButtonVariant } from '../button/context.js';
	import './button-group.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		variant?: Exclude<ButtonVariant, 'danger-soft'>;
		size?: ButtonSize;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		variant = 'soft',
		size = 'md',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	setButtonDefaults({
		get variant() {
			return variant;
		},
		get size() {
			return size;
		}
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-button-group', className]}
	data-slot="button-group"
	data-variant={variant}
	data-size={size}
	role="group"
>
	{@render children?.()}
</div>
