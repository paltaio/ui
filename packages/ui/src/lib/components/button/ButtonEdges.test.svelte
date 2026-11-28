<!--
A Start field, then a Button in each variant, named after it, and a disabled soft one.
-->
<script lang="ts">
	import Button from './Button.svelte';

	const variants = [
		['primary', 'Primary'],
		['soft', 'Soft'],
		['ghost', 'Ghost'],
		['danger', 'Danger'],
		['danger-soft', 'Danger soft']
	] as const;
</script>

<input aria-label="Start" />

<div>
	{#each variants as [variant, name] (variant)}
		<Button {variant}>{name}</Button>
	{/each}
	<Button variant="soft" disabled>Disabled soft</Button>
</div>
