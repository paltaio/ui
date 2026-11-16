<script lang="ts">
	import Button from './Button.svelte';

	let {
		loading = false,
		disabled = false,
		focusableWhenDisabled = false,
		onclick,
		onsubmit
	}: {
		loading?: boolean;
		disabled?: boolean;
		focusableWhenDisabled?: boolean;
		onclick?: () => void;
		onsubmit: () => void;
	} = $props();
</script>

<form
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit();
	}}
>
	<label>Name <input name="name" /></label>
	<Button type="submit" {loading} {disabled} {focusableWhenDisabled} {onclick}>Send</Button>
</form>
