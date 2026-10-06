<script lang="ts">
	import { iconClose } from '../../icons/index.js';
	import Button from './Button.svelte';

	const variants = ['primary', 'soft', 'ghost', 'danger'] as const;
	const sizes = ['sm', 'md'] as const;
</script>

{#each variants as variant (variant)}
	{#each sizes as size (size)}
		<Button {variant} {size}>Save</Button>
		<Button {variant} {size} disabled>Save</Button>
		<Button {variant} {size} loading>Save</Button>
		<Button {variant} {size} href="#target">Open</Button>
		<Button {variant} {size} href="#target" disabled>Open</Button>
		<Button {variant} {size} icon={iconClose} aria-label="Close" />
	{/each}
{/each}
