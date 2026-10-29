<!--
@component
A key cap: renders a `<kbd>` around the name of a key or a short combination. With `hotkey` it
shows the keys of that shortcut in force as one `<kbd>` holding key caps: one cap for the whole
combination on Apple platforms, one cap per key elsewhere. It renders nothing while the shortcut is
off.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { hotkeyKeys } from '../../keys/hotkeys.svelte.js';
	import { keyCaps, type HotkeyDefinition } from '../../keys/shortcut.js';
	import './kbd.css';

	interface Props extends Omit<HTMLAttributes<HTMLElement>, 'class'> {
		/** Shows the keys of this shortcut after the `Config` settings, in place of `children`. */
		hotkey?: HotkeyDefinition | string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLElement | null;
	}

	let { hotkey, class: className, children, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
	const shown = hotkeyKeys(() => hotkey ?? null, config);
	const caps = $derived(shown.keys ? keyCaps(shown.keys, config.messages) : []);
</script>

{#if hotkey}
	{#if caps.length > 0}
		<kbd bind:this={ref} {...rest} class={['palta-kbd-keys', className]} data-slot="kbd">
			{#each caps as cap, index (index)}
				<kbd class="palta-kbd" data-slot="kbd-key"
					>{#if cap.high}<span class="palta-kbd-mark">{cap.text}</span>{:else}{cap.text}{/if}</kbd
				>
			{/each}
		</kbd>
	{/if}
{:else}
	<kbd bind:this={ref} {...rest} class={['palta-kbd', className]} data-slot="kbd">
		{@render children?.()}
	</kbd>
{/if}
