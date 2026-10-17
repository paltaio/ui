<!--
@component
The author's name, as a `<span>`. The message is named by it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getMessageRoot } from './message.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'id'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLSpanElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const root = getMessageRoot('Message.Author');
</script>

<span
	bind:this={ref}
	{...rest}
	id={root.authorId}
	class={['palta-message-author', className]}
	data-slot="message-author"
>
	{@render children?.()}
</span>
