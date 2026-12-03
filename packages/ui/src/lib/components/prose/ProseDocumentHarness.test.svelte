<!-- HTML as a markdown renderer outputs it, in a Prose of a given size in a parent 900px wide. -->
<script lang="ts">
	import Prose from './Prose.svelte';
	import type { ProseSize } from './types.js';

	let {
		html,
		size = 'document',
		style
	}: { html: string; size?: ProseSize; style?: string } = $props();
</script>

<div style="inline-size: 900px">
	<Prose {size} {style} data-testid="prose">
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- fixed markup from the tests -->
		{@html html}
	</Prose>
</div>
