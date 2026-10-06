<!--
@component
Sets the delays for the tooltips inside it. Only one of them is open at a time. Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { defaultDelays, setTooltipProvider, TooltipProviderState } from './tooltip.svelte.js';

	interface Props {
		/** Milliseconds from the pointer entering a trigger to the tooltip opening. Defaults to 500. */
		delayDuration?: number;
		/**
		 * Milliseconds after a tooltip closes during which the next one opens at once. Defaults to
		 * 300; `0` turns it off.
		 */
		skipDelayDuration?: number;
		children?: Snippet;
	}

	let {
		delayDuration = defaultDelays.delayDuration,
		skipDelayDuration = defaultDelays.skipDelayDuration,
		children
	}: Props = $props();

	setTooltipProvider(
		new TooltipProviderState({
			get delayDuration() {
				return delayDuration;
			},
			get skipDelayDuration() {
				return skipDelayDuration;
			}
		})
	);
</script>

{@render children?.()}
