<script lang="ts">
	import type { Word } from './text.svelte.js';

	let { paragraphs }: { paragraphs: Word[][] } = $props();
</script>

{#each paragraphs as paragraph, index (index)}
	<p>
		{#each paragraph as word, at (at)}{at ? ' ' : ''}{#if word.href}<a href={word.href}
					>{word.text}</a
				>{:else}{word.text}{/if}{/each}
	</p>
{/each}
