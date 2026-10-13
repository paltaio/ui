<!--
@component
Holds the open state of one tooltip and connects its `Tooltip.Trigger` and `Tooltip.Content`.
Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { isComposing } from '../../keys/composition.js';
	import { getTooltipProvider, setTooltipRoot, TooltipRootState } from './tooltip.svelte.js';

	interface Props {
		/** Bindable. */
		open?: boolean;
		/** Called when the tooltip opens or closes through the trigger, Escape, or another tooltip. */
		onOpenChange?: (open: boolean) => void;
		/** Overrides the delay of the provider for this tooltip. */
		delayDuration?: number;
		/** Keeps the tooltip closed. */
		disabled?: boolean;
		children?: Snippet;
	}

	let {
		open = $bindable(false),
		onOpenChange,
		delayDuration,
		disabled = false,
		children
	}: Props = $props();

	const uid = $props.id();
	const root = new TooltipRootState(
		{
			get open() {
				return open;
			},
			setOpen(value) {
				if (open === value) return;
				open = value;
				onOpenChange?.(value);
			},
			get delayDuration() {
				return delayDuration;
			},
			get disabled() {
				return disabled;
			}
		},
		getTooltipProvider(),
		`palta-tooltip-${uid}`
	);
	setTooltipRoot(root);

	$effect(() => {
		if (open) root.provider.opened(root);
		else root.provider.closed(root);
	});

	// The parent owns `open` and hears about the close through `onOpenChange`. Deriving the open
	// state from `disabled` would leave `open` true and show the tooltip again once re-enabled.
	$effect(() => {
		if (open && disabled) root.close();
	});

	$effect(() => {
		if (!open) return;
		const off = [
			on(document, 'keydown', (event) => {
				if (event.key !== 'Escape' || event.defaultPrevented || isComposing(event)) return;
				// Prevented, so a popover or dialog around the tooltip stays open.
				event.preventDefault();
				root.close();
			}),
			// Scrolling a container of the trigger moves it away from the content.
			on(
				window,
				'scroll',
				(event) => {
					const trigger = root.triggerNode;
					if (trigger && event.target instanceof Node && event.target.contains(trigger)) {
						root.close();
					}
				},
				{ capture: true, passive: true }
			)
		];
		return () => {
			for (const stop of off) stop();
		};
	});

	$effect(() => () => root.destroy());
</script>

{@render children?.()}
