<!--
One binding inside a `Config` with these `hotkeys` and `messages`, beside a textarea and a button.
-->
<script lang="ts">
	import Config from '../config/Config.svelte';
	import type { ConfigProps } from '../config/context.js';
	import Bound from './Bound.test.svelte';
	import type { HotkeyBinding, HotkeyOptions } from './hotkeys.svelte.js';
	import type { HotkeyDefinition } from './shortcut.js';

	let {
		shortcut,
		options,
		hotkeys,
		messages,
		onFire,
		onBind
	}: {
		shortcut: HotkeyDefinition | string;
		options?: HotkeyOptions;
		hotkeys?: ConfigProps['hotkeys'];
		messages?: ConfigProps['messages'];
		onFire?: () => void;
		onBind?: (binding: HotkeyBinding) => void;
	} = $props();
</script>

<Config {hotkeys} {messages}>
	<Bound {shortcut} {options} {onFire} {onBind} />
</Config>
<textarea aria-label="Notes"></textarea>
<button type="button">Outside</button>
