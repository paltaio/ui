<!--
Two definitions that share the id `id`, one with `mod+1` and one with `mod+2`, each bound while
its flag is set.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import Region from './Region.test.svelte';
	import { defineHotkey } from './shortcut.js';

	let {
		id,
		first = false,
		second = false
	}: { id: string; first?: boolean; second?: boolean } = $props();

	const one = untrack(() => defineHotkey({ id, keys: 'mod+1' }));
	const two = untrack(() => defineHotkey({ id, keys: 'mod+2' }));
</script>

{#if first}
	<Region bindings={[{ shortcut: one }]} />
{/if}
{#if second}
	<Region bindings={[{ shortcut: two }]} />
{/if}
