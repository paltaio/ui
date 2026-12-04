<!--
@component
One item shortcut of the open palette, bound in its scope. It renders nothing.
-->
<script lang="ts">
	import { bindHotkey } from '../../keys/hotkeys.svelte.js';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';

	let {
		shortcut,
		onPress
	}: {
		shortcut: HotkeyDefinition;
		onPress: (event: KeyboardEvent) => void;
	} = $props();

	bindHotkey(
		() => shortcut,
		(event) => onPress(event)
	);
</script>
