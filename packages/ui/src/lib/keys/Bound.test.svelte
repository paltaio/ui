<!--
One binding in the nearest scope, its `keyshortcuts` as text, and `Kbd` showing its definition.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import Kbd from '../components/kbd/Kbd.svelte';
	import { hotkey, type HotkeyBinding, type HotkeyOptions } from './hotkeys.svelte.js';
	import type { HotkeyDefinition } from './shortcut.js';

	let {
		shortcut,
		options,
		onFire,
		onBind
	}: {
		shortcut: HotkeyDefinition | string;
		options?: HotkeyOptions;
		onFire?: () => void;
		onBind?: (binding: HotkeyBinding) => void;
	} = $props();

	const binding = untrack(() => hotkey(shortcut, () => onFire?.(), options));
	untrack(() => onBind?.(binding));
</script>

<p data-testid="keyshortcuts">{binding.keyshortcuts ?? 'none'}</p>
{#if typeof shortcut !== 'string'}
	<span data-testid="kbd"><Kbd hotkey={shortcut} /></span>
{/if}
