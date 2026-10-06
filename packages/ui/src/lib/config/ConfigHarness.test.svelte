<script lang="ts">
	import Config from './Config.svelte';
	import ConfigProbe from './ConfigProbe.test.svelte';
	import type { ConfigProps } from './context.js';

	type Settings = Omit<ConfigProps, 'children'>;

	let { outer, inner }: { outer: Settings; inner?: Settings } = $props();
</script>

<Config {...outer}>
	{#if inner}
		<Config {...inner}>
			<ConfigProbe />
		</Config>
	{:else}
		<ConfigProbe />
	{/if}
</Config>
