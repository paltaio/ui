<script lang="ts">
	import Button from './Button.svelte';

	let { loading = false, onsubmit }: { loading?: boolean; onsubmit: () => void } = $props();
</script>

<form
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit();
	}}
>
	<label>Name <input name="name" /></label>
	<Button type="submit" {loading}>Send</Button>
</form>
