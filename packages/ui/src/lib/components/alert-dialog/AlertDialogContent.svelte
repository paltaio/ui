<!--
@component
The confirmation dialog, a native `<dialog>` with `role="alertdialog"` shown with `showModal()`.
A press on the backdrop does not close it.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import DialogContent from '../dialog/DialogContent.svelte';
	import { getDialogRoot } from '../dialog/dialog.svelte.js';

	type Props = Omit<
		ComponentProps<typeof DialogContent>,
		| 'side'
		| 'swipe'
		| 'handle'
		| 'size'
		| 'height'
		| 'sheetBelow'
		| 'closeButton'
		| 'interactOutsideBehavior'
	>;

	let { ref = $bindable(null), ...rest }: Props = $props();

	// Throws with this part's name before Dialog.Content reads the root.
	getDialogRoot('AlertDialog.Content');
</script>

<DialogContent bind:ref {...rest} />
