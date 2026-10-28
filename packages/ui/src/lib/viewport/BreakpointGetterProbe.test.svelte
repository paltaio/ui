<script lang="ts">
	import { Breakpoint, type BreakpointWidth } from './breakpoint.svelte.js';

	let { width }: { width: BreakpointWidth } = $props();

	const point = new Breakpoint(() => width);
	const first = point.below;
</script>

<p data-testid="getter" data-first={first}>{point.below}</p>
