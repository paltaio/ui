<!--
The body of the Rename dialog. Save and close closes the dialog, waits until this form has
unmounted, then raises the toast, as code does when a request ends after its dialog is gone.
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button, Dialog, Field, Input, toast } from '#lib';

	let { onclose }: { onclose: () => void } = $props();

	const gone = new Promise<void>((resolve) => onDestroy(resolve));

	async function save() {
		onclose();
		await gone;
		toast('Renamed');
	}
</script>

<Dialog.Title>Rename</Dialog.Title>
<Field label="Name">
	{#snippet child({ props })}
		<Input {...props} name="name" value="nightly" />
	{/snippet}
</Field>
<div class="actions">
	<Dialog.Close>
		{#snippet child({ props })}
			<Button {...props}>Cancel</Button>
		{/snippet}
	</Dialog.Close>
	<Button variant="primary" onclick={save}>Save and close</Button>
</div>

<style>
	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}
</style>
