<script lang="ts">
	import ScrollArea from './ScrollArea.svelte';
	import type { ScrollAreaOrientation } from './types.js';

	let {
		grow = 0,
		orientation = 'vertical',
		bounded = true
	}: {
		/** The height of a block above the rows inside the area. */
		grow?: number;
		orientation?: ScrollAreaOrientation;
		/** Gives the area a fixed height; without it the area is as tall as its rows. */
		bounded?: boolean;
	} = $props();
</script>

<div data-testid="page" style="block-size: 300px; overflow: auto">
	<div style="block-size: 400px"></div>
	<ScrollArea data-testid="area" {orientation} style={bounded ? 'block-size: 200px' : undefined}>
		<div style="block-size: {grow}px"></div>
		{#each { length: 30 }, index (index)}
			<p data-testid="row" style="margin: 0; block-size: 40px">Snapshot {index + 1}</p>
		{/each}
	</ScrollArea>
	<div style="block-size: 1000px"></div>
</div>
