<!--
@component
The part the trigger opens and closes: a `Collapsible.Content` around a `<div>` that holds the
`ToolCall.Input` and `ToolCall.Output` sections.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Collapsible from '../collapsible/index.js';

	type Props = ComponentProps<typeof Collapsible.Content>;

	let { ref = $bindable(null), children, ...rest }: Props = $props();
</script>

<Collapsible.Content bind:ref {...rest}>
	<div class="palta-tool-call-content" data-slot="tool-call-content">
		{@render children?.()}
	</div>
</Collapsible.Content>
