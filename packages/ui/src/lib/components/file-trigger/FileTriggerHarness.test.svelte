<!-- A FileTrigger as its own button, or rendered onto a Button through `child`. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Button from '../button/Button.svelte';
	import FileTrigger from './FileTrigger.svelte';

	let {
		theme,
		asButton = false,
		loading = false,
		...props
	}: Omit<ComponentProps<typeof FileTrigger>, 'children' | 'child'> & {
		theme?: string;
		asButton?: boolean;
		loading?: boolean;
	} = $props();
</script>

<div data-theme={theme} style="padding: 16px; background-color: var(--palta-color-surface-card)">
	{#if asButton}
		<FileTrigger {...props}>
			{#snippet child({ props: trigger })}
				<Button {...trigger} {loading}>Attach files</Button>
			{/snippet}
		</FileTrigger>
	{:else}
		<FileTrigger {...props}>Attach files</FileTrigger>
	{/if}
</div>
