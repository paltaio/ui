<!--
@component
Holds the open state of one popover and connects its parts. Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import { PopoverState, setPopover } from './popover.svelte.js';

	interface Props {
		/** Bindable. */
		open?: boolean;
		/**
		 * Called when the trigger, `Popover.Close`, Escape, or a press or focus outside opens or closes
		 * the popover.
		 */
		onOpenChange?: (open: boolean) => void;
		children?: Snippet;
	}

	let { open = $bindable(false), onOpenChange, children }: Props = $props();

	const uid = $props.id();
	const config = getConfig();
	const popover = new PopoverState(`palta-popover-${uid}`, {
		get open() {
			return open;
		},
		setOpen(value) {
			if (open === value) return;
			open = value;
			onOpenChange?.(value);
		},
		get dir() {
			return config.dir;
		}
	});
	setPopover(popover);

	$effect(() => {
		if (popover.open) return popover.listen();
	});
</script>

{@render children?.()}
