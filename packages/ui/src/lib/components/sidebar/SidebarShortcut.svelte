<!--
@component
The sidebar's shortcut in a scope of its own on `element`. It renders nothing, so the scope never
becomes the nearest one of the app content inside the sidebar.
-->
<script lang="ts">
	import { bindHotkey, hotkeyScope } from '../../keys/hotkeys.svelte.js';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';

	let {
		element,
		shortcut,
		activation,
		onPress
	}: {
		element: HTMLElement | null;
		shortcut: HotkeyDefinition | string;
		activation: 'focus' | 'page';
		onPress: () => void;
	} = $props();

	const scope = hotkeyScope({
		get activation() {
			return activation;
		}
	});
	bindHotkey(
		() => shortcut,
		() => onPress()
	);

	$effect(() => {
		if (element) return scope.attach(element);
	});
</script>
