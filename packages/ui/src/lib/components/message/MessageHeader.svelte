<!--
@component
The row above the body, on the message's side: `Message.Author`, `Message.Time`, and anything else
such as a `StatusBadge`. Renders a `<header>`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();
</script>

<header
	bind:this={ref}
	{...rest}
	class={['palta-message-header', className]}
	data-slot="message-header"
>
	{@render children?.()}
</header>
