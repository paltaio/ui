<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Messages } from '../../config/messages.js';
	import Spinner from './Spinner.svelte';

	let {
		messages,
		reducedMotion = false
	}: { messages?: Partial<Messages>; reducedMotion?: boolean } = $props();
</script>

<Config {messages}>
	<div data-rm={reducedMotion ? '' : undefined}>
		<Spinner />
	</div>
</Config>
