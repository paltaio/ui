<!--
@component
Holds the open state of one confirmation dialog and connects its parts. Renders no element.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DialogRootState, setDialogRoot } from '../dialog/dialog.svelte.js';

	interface Props {
		/** Bindable. */
		open?: boolean;
		/**
		 * Called when the trigger opens the dialog, or Cancel, Action, Escape, or a
		 * `<form method="dialog">` closes it.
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
			`palta-alert-dialog-${uid}`,
			true
		)
	);
</script>

{@render children?.()}
