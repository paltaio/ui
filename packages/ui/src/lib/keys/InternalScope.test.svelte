<!--
A scope and its Escape binding, made by a component that renders nothing and attaches the scope
to the element it is handed, as a library component does around consumer content.
-->
<script lang="ts">
	import { hotkey, hotkeyScope } from './hotkeys.svelte.js';

	let {
		element,
		gate,
		onFire
	}: {
		element: HTMLElement | undefined;
		/** Read at each keydown: the scope is active while `active` is true. */
		gate: { active: boolean };
		onFire?: (name: string) => void;
	} = $props();

	const scope = hotkeyScope({ when: () => gate.active });
	hotkey('escape', () => onFire?.('internal'));

	$effect(() => {
		if (element) return scope.attach(element);
	});
</script>
