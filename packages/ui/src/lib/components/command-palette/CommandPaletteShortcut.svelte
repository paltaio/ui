<!--
@component
The shortcut that opens the palette, in a page scope of its own on `document.body`: active wherever
focus is, also in text fields and editors, outside a modal dialog. It renders nothing, so the scope
never becomes the nearest one of the app content around it.
-->
<script lang="ts">
	import { bindHotkey, hotkeyScope } from '../../keys/hotkeys.svelte.js';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';

	let {
		shortcut,
		onPress
	}: {
		shortcut: HotkeyDefinition | string;
		onPress: () => void;
	} = $props();

	const scope = hotkeyScope({ activation: 'page' });
	bindHotkey(
		() => shortcut,
		() => onPress(),
		{ inText: true }
	);

	$effect(() => scope.attach(document.body));
</script>
