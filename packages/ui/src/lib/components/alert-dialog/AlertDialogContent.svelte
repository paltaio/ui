<!--
@component
The confirmation dialog, a native `<dialog>` with `role="alertdialog"` shown with `showModal()`.
A press on the backdrop does not close it.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import DialogContent from '../dialog/DialogContent.svelte';

	type Props = Omit<
		ComponentProps<typeof DialogContent>,
		'side' | 'swipe' | 'handle' | 'interactOutsideBehavior'
	>;

	let { ref = $bindable(null), ...rest }: Props = $props();
</script>

<DialogContent bind:ref {...rest} />
