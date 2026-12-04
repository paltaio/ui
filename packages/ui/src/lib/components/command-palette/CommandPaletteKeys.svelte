<!--
@component
The shortcuts of the open palette, in a focus scope on its dialog: the palette's own keys close it,
and each shortcut of the items of the page runs its first enabled item. It renders nothing of its
own and no app content.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import { bindHotkey, hotkeyScope } from '../../keys/hotkeys.svelte.js';
	import { platformOf } from '../../keys/platform.svelte.js';
	import { keyShortcuts, resolveShortcut, type HotkeyDefinition } from '../../keys/shortcut.js';
	import CommandPaletteItemShortcut from './CommandPaletteItemShortcut.svelte';
	import type { CommandGroup } from './types.js';

	let {
		dialog,
		shortcut,
		page,
		groups,
		onWarn,
		onClose,
		onItem
	}: {
		dialog: HTMLDialogElement | null;
		shortcut: HotkeyDefinition | string | false;
		/** Changes with the page, so each page binds its own shortcuts. */
		page: string;
		/** The page's own groups, whose items' shortcuts are bound, filtered or not. */
		groups: readonly CommandGroup[];
		/** Called with a warning for a shortcut that is not bound. */
		onWarn: (message: string) => void;
		onClose: () => void;
		onItem: (shortcut: HotkeyDefinition, event: KeyboardEvent) => void;
	} = $props();

	const config = getConfig();
	const scope = hotkeyScope({ activation: 'focus' });
	bindHotkey(
		() => (shortcut === false ? null : shortcut),
		() => onClose(),
		{ inText: true }
	);

	$effect(() => {
		if (dialog) return scope.attach(dialog);
	});

	/**
	 * The shortcuts of the enabled items, each once, leaving out those that take Escape, Mod+Enter
	 * or the palette's own keys.
	 */
	const shortcuts = $derived.by(() => {
		const platform = platformOf(config) ?? 'other';
		const keysOf = (keys: HotkeyDefinition | string) => {
			const resolved = resolveShortcut(keys, config.hotkeys, platform).keys;
			return resolved ? keyShortcuts(resolved, 'other') : null;
		};
		const reserved = [keysOf('mod+enter'), shortcut === false ? null : keysOf(shortcut)];
		const taken: string[] = [];
		const out: HotkeyDefinition[] = [];
		for (const group of groups) {
			for (const item of group.items) {
				const definition = item.shortcut;
				if (!definition || item.disabled || taken.includes(definition.id)) continue;
				taken.push(definition.id);
				const keys = keysOf(definition);
				if (!keys) continue;
				if (/(^|\+)Escape$/.test(keys) || reserved.includes(keys)) {
					onWarn(
						`CommandPalette: the shortcut of the item "${item.id}" takes keys of the palette's own and is not bound`
					);
					continue;
				}
				out.push(definition);
			}
		}
		return out;
	});
</script>

{#key page}
	{#each shortcuts as definition (definition.id)}
		<CommandPaletteItemShortcut
			shortcut={definition}
			onPress={(event) => onItem(definition, event)}
		/>
	{/each}
{/key}
