<!--
A binding inside a focus scope, inside a `Config`.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import Bound from './Bound.test.svelte';
	import Region from './Region.test.svelte';
	import type { HotkeyDefinition } from './shortcut.js';

	let { shortcut }: { shortcut: HotkeyDefinition } = $props();
</script>

<Config>
	<Region label="Region" scope={{}}>
		<Bound {shortcut} />
	</Region>
</Config>
