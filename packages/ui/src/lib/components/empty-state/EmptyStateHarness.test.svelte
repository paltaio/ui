<!-- Both sizes with every part and a long unbroken query, on each surface they sit on. -->
<script lang="ts">
	import { iconInbox } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import EmptyState from './EmptyState.svelte';

	let { theme, width = 480 }: { theme?: string; width?: number } = $props();

	const query = `gpu-node-${'7f3a9c2e41b8d605'.repeat(4)}`;
	const sizes = ['md', 'sm'] as const;
	const surfaces = ['base', 'canvas', 'card'] as const;
	/** The `ref` of each state, by its test id. */
	const refs: Record<string, HTMLDivElement | null> = $state(
		Object.fromEntries(
			surfaces.flatMap((surface) => sizes.map((size) => [`${surface}-${size}`, null]))
		)
	);
</script>

<div
	data-theme={theme}
	data-testid="harness"
	data-ref={refs['base-md']?.dataset.testid}
	style:inline-size={`${width}px`}
>
	{#each surfaces as surface (surface)}
		<div style:background-color={`var(--palta-color-surface-${surface})`}>
			{#each sizes as size (size)}
				<EmptyState
					bind:ref={refs[`${surface}-${size}`]}
					{size}
					icon={iconInbox}
					title={`No hosts match "${query}"`}
					data-testid={`${surface}-${size}`}
				>
					Check the spelling of "{query}", or clear the search.
					{#snippet action()}
						<Button {size}>Clear search</Button>
					{/snippet}
				</EmptyState>
			{/each}
		</div>
	{/each}
</div>
