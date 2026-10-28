<script lang="ts">
	import { untrack } from 'svelte';
	import { Breakpoint, type BreakpointWidth } from './breakpoint.svelte.js';

	let { width }: { width: BreakpointWidth } = $props();

	const point = new Breakpoint(untrack(() => width));
</script>

<p data-testid={width}>{point.below}</p>
