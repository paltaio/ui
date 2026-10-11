<!-- A code block in a column of a given width, on the canvas surface. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import CodeBlock from './CodeBlock.svelte';

	let {
		theme,
		width = 320,
		highlighted = false,
		...props
	}: {
		theme?: string;
		width?: number;
		/** Renders the code through a children snippet with marked-up tokens. */
		highlighted?: boolean;
	} & ComponentProps<typeof CodeBlock> = $props();
</script>

<div
	data-theme={theme}
	data-testid="column"
	style:inline-size={`${width}px`}
	style="padding: 16px; background-color: var(--palta-color-surface-canvas)"
>
	{#if highlighted}
		<CodeBlock {...props}
			><span style:color="var(--palta-code-keyword)">const</span> limit =
			<span style:color="var(--palta-code-number)">5</span>;</CodeBlock
		>
	{:else}
		<CodeBlock {...props} />
	{/if}
</div>
