<!--
@component
One message in a transcript, as an `<article>` named by its `Message.Author` and `Message.Time`,
or by `label`. A bubble inside a surface Card, a Dialog, a Popover, a HoverCard, a card Table, a
ToolCall, a Question, a Callout or another bubble draws no edge and takes a CodeBlock's sunken
fill.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { findFrame, inBox } from '../../frame/frame.svelte.js';
	import { MessageRootState, setMessageRoot } from './message.svelte.js';
	import type { MessageAlign, MessageVariant } from './types.js';
	import { Arrival } from '../../motion/enter.svelte.js';
	import './message.css';
	import '../../motion/enter.css';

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
		onanimationend,
		...rest
	}: Props = $props();

	const arrival = new Arrival();

	const uid = $props.id();
	const root = new MessageRootState(
		`palta-message-${uid}`,
		() => streaming,
		() => variant === 'bubble'
	);
	const frame = findFrame();
	setMessageRoot(root);
</script>

<article
	bind:this={ref}
	{...rest}
	class={['palta-message', className]}
	data-entering={arrival.entering ? '' : undefined}
	onanimationend={arrival.entering
		? (event) => {
				arrival.end(event, event.currentTarget);
				onanimationend?.(event);
			}
		: onanimationend}
	data-slot="message"
	data-align={align}
	data-variant={variant}
	data-streaming={streaming ? '' : undefined}
	data-framed={inBox(frame()) ? '' : undefined}
	aria-label={label || undefined}
	aria-labelledby={label ? undefined : `${root.authorId} ${root.timeId}`}
>
	{@render children?.()}
</article>
