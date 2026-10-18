<!--
@component
The part the trigger opens and closes: a `Collapsible.Content` around a `<div>` that holds the
thinking's text.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Collapsible from '../collapsible/index.js';
	import { getReasoningRoot } from './reasoning.svelte.js';

	type Props = Omit<ComponentProps<typeof Collapsible.Content>, 'duration' | 'easing'>;

	let { ref = $bindable(null), children, ...rest }: Props = $props();

	const root = getReasoningRoot('Reasoning.Content');

	function register(node: HTMLElement) {
		root.content = node;
		return () => {
			if (root.content === node) root.content = null;
		};
	}
</script>

<Collapsible.Content bind:ref {...rest} {@attach register}>
	<div class="palta-reasoning-content" data-slot="reasoning-content">
		{@render children?.()}
	</div>
</Collapsible.Content>
