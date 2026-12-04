<!--
Inputs of both sizes with a plain Kbd at the end, and the same with a Kbd showing a shortcut.
-->
<script lang="ts">
	import Kbd from '../kbd/Kbd.svelte';
	import Input from './Input.svelte';
</script>

<div style="display: grid; gap: 16px; inline-size: 320px; padding: 16px">
	<Input size="sm" aria-label="Plain sm">
		{#snippet end()}
			<Kbd>K</Kbd>
		{/snippet}
	</Input>
	<Input size="sm" aria-label="Hotkey sm">
		{#snippet end()}
			<Kbd hotkey="mod+k" />
		{/snippet}
	</Input>
	<Input size="md" aria-label="Plain md">
		{#snippet end()}
			<Kbd>K</Kbd>
		{/snippet}
	</Input>
	<Input size="md" aria-label="Hotkey md">
		{#snippet end()}
			<Kbd hotkey="mod+k" />
		{/snippet}
	</Input>
</div>
