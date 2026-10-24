<!--
@component
A model's thinking inside an assistant turn: a `Reasoning.Trigger` that opens and closes a
`Reasoning.Content`. It opens when the thinking starts streaming and closes when it ends, unless the
reader has opened or closed it. Renders a `<div>`.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { CollapsibleRootState, setCollapsibleRoot } from '../collapsible/collapsible.svelte.js';
	import { setReasoningRoot, type ReasoningRootState } from './reasoning.svelte.js';
	import { Arrival } from '../../motion/enter.svelte.js';
	import './reasoning.css';
	import '../../motion/enter.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** The thinking is still arriving. */
		streaming?: boolean;
		/** Milliseconds the thinking took, shown once `streaming` is false. */
		duration?: number;
		/**
		 * Opens when streaming starts and closes when it ends. With `false` only the reader and the
		 * app open and close it.
		 */
		auto?: boolean;
		/** Bindable. Defaults to `true` when `streaming` and `auto` are both true at mount. */
		open?: boolean;
		/** Called when the trigger, page search, or an automatic open or close changes `open`. */
		onOpenChange?: (open: boolean) => void;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		streaming = false,
		duration,
		auto = true,
		// A fallback that reads `streaming` would follow it and drop the reader's toggles.
		open = $bindable(untrack(() => streaming && auto)),
		onOpenChange,
		class: className,
		children,
		ref = $bindable(null),
		onanimationend,
		...rest
	}: Props = $props();

	const arrival = new Arrival();

	const uid = $props.id();
	/** Set once the reader opens or closes the block, by the trigger or page search. */
	let toggled = false;

	setCollapsibleRoot(
		new CollapsibleRootState(
			{
				get open() {
					return open;
				},
				setOpen(value) {
					if (open === value) return;
					toggled = true;
					open = value;
					onOpenChange?.(value);
				},
				disabled: false
			},
			`palta-reasoning-${uid}-content`
		)
	);

	const root: ReasoningRootState = {
		get streaming() {
			return streaming;
		},
		get duration() {
			return duration;
		},
		content: null
	};
	setReasoningRoot(root);

	// A stream that starts opens the block and its end closes it, unless the reader has opened or
	// closed it. It stays open while focus is in the content, so focus never drops to the body.
	let previous = untrack(() => streaming);
	$effect.pre(() => {
		const now = streaming;
		if (now === previous) return;
		previous = now;
		untrack(() => {
			if (!auto || toggled || open === now) return;
			if (!now && root.content?.contains(root.content.ownerDocument.activeElement)) return;
			open = now;
			onOpenChange?.(now);
		});
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-reasoning', className]}
	data-entering={arrival.entering ? '' : undefined}
	onanimationend={arrival.entering
		? (event) => {
				arrival.end(event, event.currentTarget);
				onanimationend?.(event);
			}
		: onanimationend}
	data-slot="reasoning"
	data-state={open ? 'open' : 'closed'}
	data-streaming={streaming ? '' : undefined}
>
	{@render children?.()}
</div>
