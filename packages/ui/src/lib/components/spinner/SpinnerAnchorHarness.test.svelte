<script lang="ts">
	import Spinner from './Spinner.svelte';

	/** `grow` is the height of a block below the spinner. */
	let { grow = 0 }: { grow?: number } = $props();
</script>

<div data-testid="scroller" style="block-size: 200px; overflow: auto">
	<div style="block-size: 400px"></div>
	<p style="display: flex; align-items: center; gap: 8px; margin: 0">
		<Spinner /> Loading the folder
	</p>
	<div style="block-size: {grow}px"></div>
	<div style="block-size: 1000px"></div>
</div>
