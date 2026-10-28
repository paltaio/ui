<!--
One scope and its Escape binding, attached to a `<section>` that `k` replaces, the old one fading
out while the new one mounts.
-->
<script lang="ts">
	import { fade } from 'svelte/transition';
	import { hotkey, hotkeyScope } from './hotkeys.svelte.js';

	let { k, onFire }: { k: number; onFire?: () => void } = $props();

	const scope = hotkeyScope();
	hotkey('escape', () => onFire?.());
</script>

{#key k}
	<section aria-label={`Region ${k}`} {@attach scope.attach} out:fade={{ duration: 100 }}>
		<button type="button">Button {k}</button>
	</section>
{/key}
