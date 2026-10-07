<!--
@component
Renders a `<button type="button">` that closes the dialog without taking the action. It has focus
when the dialog opens. With a `child` snippet it renders nothing itself: spread the snippet's
`props` onto a button of your own, such as a `Button`.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import DialogButton from '../dialog/DialogButton.svelte';

	type Props = Omit<ComponentProps<typeof DialogButton>, 'part'>;

	let { ref = $bindable(null), ...rest }: Props = $props();
</script>

<DialogButton bind:ref {...rest} part="cancel" />
