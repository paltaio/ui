<!--
Character key bindings in two focus scopes: "Toolbar" holds two buttons, "Single" one.
-->
<script module lang="ts">
	import { defineHotkey } from './shortcut.js';

	export const toolbarDigit = defineHotkey({ id: 'toolbar.digit', keys: '1' });
	export const singleDigit = defineHotkey({ id: 'single.digit', keys: '2' });
</script>

<script lang="ts">
	import Config from '../config/Config.svelte';
	import Region from './Region.test.svelte';

	let { onFire }: { onFire?: (name: string) => void } = $props();
</script>

<Config hotkeys={{ platform: 'other' }}>
	<Region label="Toolbar" scope={{}} {onFire} bindings={[{ shortcut: toolbarDigit }]}>
		<button type="button">Bold</button>
		<button type="button">Italic</button>
	</Region>
	<Region label="Single" scope={{}} {onFire} bindings={[{ shortcut: singleDigit }]}>
		<button type="button">Alone</button>
	</Region>
</Config>
