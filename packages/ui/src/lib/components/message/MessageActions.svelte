<!--
@component
The row of buttons below the body, on the message's side. With `reveal="hover"` and a mouse, it
shows while the pointer is over the message or keyboard focus is inside it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { MessageReveal } from './types.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Defaults to `always`. */
		reveal?: MessageReveal;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		reveal = 'always',
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-message-actions', className]}
	data-slot="message-actions"
	data-reveal={reveal}
>
	{@render children?.()}
</div>
