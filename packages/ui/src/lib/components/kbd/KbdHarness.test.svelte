<script lang="ts">
	import Kbd from './Kbd.svelte';

	const surfaces = ['base', 'card', 'overlay'] as const;
</script>

{#each surfaces as surface (surface)}
	<div style:background-color={`var(--palta-color-surface-${surface})`}>
		<p data-testid={`with-${surface}`}>Press <Kbd>Ctrl</Kbd> <Kbd>K</Kbd> to search</p>
		<p data-testid={`without-${surface}`}>Press Ctrl K to search</p>
	</div>
{/each}
