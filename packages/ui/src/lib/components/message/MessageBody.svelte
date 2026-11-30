<!--
@component
The message's content, such as a `Prose`. With `variant="bubble"` it is the bubble. While the
message streams it ends with a pulsing mark.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { findFrame, setFrame } from '../../frame/frame.svelte.js';
	import { getMessageRoot } from './message.svelte.js';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let { class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const root = getMessageRoot('Message.Body');
	const outer = findFrame();
	setFrame(() => (root.bubble ? 'box' : outer()));
</script>

<div bind:this={ref} {...rest} class={['palta-message-body', className]} data-slot="message-body">
	{@render children?.()}
	{#if root.streaming}
		<span class="palta-message-streaming" data-slot="message-streaming" aria-hidden="true"></span>
	{/if}
</div>
