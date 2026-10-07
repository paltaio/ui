<!--
@component
Renders a `<button type="button">` that takes the action. A click closes the dialog after the
element's own click handlers run, unless one of them calls `event.preventDefault()`. With a
`child` snippet it renders nothing itself: spread the snippet's `props` onto a button of your own,
such as a `Button`.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import DialogButton from '../dialog/DialogButton.svelte';

	type Props = Omit<ComponentProps<typeof DialogButton>, 'part'>;

	let { ref = $bindable(null), ...rest }: Props = $props();
</script>

<DialogButton bind:ref {...rest} part="action" />
