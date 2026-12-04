<!--
@component
The palette's footer, hidden from assistive technology: what Enter does on the highlighted row,
Mod+Enter with the fallback row while one shows, and what Escape does. `content` replaces them.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import Kbd from '../kbd/Kbd.svelte';
	import { getCommandPalette } from './command-palette.svelte.js';
	import { moreText, type PaletteRow } from './view.js';

	let {
		highlighted,
		fallback,
		content
	}: {
		highlighted: PaletteRow | null;
		fallback: PaletteRow | null;
		content?: Snippet;
	} = $props();

	const palette = getCommandPalette('CommandPalette.Content');
	const config = getConfig();
	const messages = $derived(config.messages);

	const enterWord = $derived.by(() => {
		if (!highlighted) return null;
		const item = highlighted.item;
		if (!item) return moreText(config, highlighted.more);
		return item.verb ?? (item.page ? messages.commandOpen : messages.commandRun);
	});
	const escapeWord = $derived(
		palette.query !== ''
			? messages.commandClear
			: palette.depth > 0
				? messages.commandBack
				: messages.close
	);
</script>

<div class="palta-command-palette-footer" data-slot="command-palette-footer" aria-hidden="true">
	{#if content}
		{@render content()}
	{:else}
		{#if enterWord}
			<span class="palta-command-palette-hint">
				<Kbd>{messages.keyEnter}</Kbd>
				<span class="palta-command-palette-hint-text">{enterWord}</span>
			</span>
		{/if}
		{#if fallback?.item}
			<span class="palta-command-palette-hint" data-hint="fallback">
				<Kbd hotkey="mod+enter" />
				<span class="palta-command-palette-hint-text">{fallback.item.label}</span>
			</span>
		{/if}
		<span class="palta-command-palette-hint" data-hint="escape">
			<Kbd>{messages.keyEscape}</Kbd>
			<span class="palta-command-palette-hint-text">{escapeWord}</span>
		</span>
	{/if}
</div>
