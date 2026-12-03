<!-- A code block in a column of a given width, on the canvas surface, with an element after it. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Config from '../../config/Config.svelte';
	import CodeBlock from './CodeBlock.svelte';

	let {
		theme,
		width = 320,
		locale,
		highlighted = false,
		markup = false,
		...props
	}: {
		theme?: string;
		width?: number;
		locale?: string;
		/** Renders the code through a children snippet with marked-up tokens. */
		highlighted?: boolean;
		/** Renders each line of the code through a children snippet, in a span of its own. */
		markup?: boolean;
	} & ComponentProps<typeof CodeBlock> = $props();
</script>

<Config {locale}>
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
		{:else if markup}
			<CodeBlock {...props}
				>{#each props.code.split('\n') as line, index (index)}{index > 0 ? '\n' : ''}<span
						style:color="var(--palta-code-keyword)">{line}</span
					>{/each}</CodeBlock
			>
		{:else}
			<CodeBlock {...props} />
		{/if}
		<div data-testid="after"></div>
	</div>
</Config>
