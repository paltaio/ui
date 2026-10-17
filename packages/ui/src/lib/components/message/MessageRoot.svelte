<!--
@component
One message in a transcript, as an `<article>` named by its `Message.Author` and `Message.Time`,
or by `label`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { MessageRootState, setMessageRoot } from './message.svelte.js';
	import type { MessageAlign, MessageVariant } from './types.js';
	import './message.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLElement>,
		'class' | 'role' | 'aria-label' | 'aria-labelledby'
	> {
		/** The side the message sits on. Defaults to `start`. */
		align?: MessageAlign;
		/** Defaults to `plain`. */
		variant?: MessageVariant;
		/** The message is still arriving: the body ends with a pulsing mark. */
		streaming?: boolean;
		/** Accessible name. Without it the name comes from the author and the time. */
		label?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let {
		align = 'start',
		variant = 'plain',
		streaming = false,
		label,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const root = new MessageRootState(`palta-message-${uid}`, () => streaming);
	setMessageRoot(root);
</script>

<article
	bind:this={ref}
	{...rest}
	class={['palta-message', className]}
	data-slot="message"
	data-align={align}
	data-variant={variant}
	data-streaming={streaming ? '' : undefined}
	aria-label={label || undefined}
	aria-labelledby={label ? undefined : `${root.authorId} ${root.timeId}`}
>
	{@render children?.()}
</article>
