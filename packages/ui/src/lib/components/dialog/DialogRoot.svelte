<!--
@component
Holds the open state of one dialog or sheet and connects its parts. Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DialogRootState, setDialogRoot } from './dialog.svelte.js';

	interface Props {
		/** Bindable. */
		open?: boolean;
		/**
		 * Called when the trigger opens the dialog, or a close button, Escape, the backdrop, a swipe,
		 * or a `<form method="dialog">` closes it.
		 */
		onOpenChange?: (open: boolean) => void;
		children?: Snippet;
	}

	let { open = $bindable(false), onOpenChange, children }: Props = $props();

	const uid = $props.id();
	setDialogRoot(
		new DialogRootState(
			{
				get open() {
					return open;
				},
				setOpen(value) {
					if (open === value) return;
					open = value;
					onOpenChange?.(value);
				}
			},
			`palta-dialog-${uid}`,
			false
		)
	);
</script>

{@render children?.()}
