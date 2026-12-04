<!--
@component
Holds the state of one command palette: open, its page stack and its query. Renders no element of
its own: a `Dialog.Root` around `CommandPalette.Trigger` and `CommandPalette.Content`, and the
shortcut that opens the palette from anywhere on the page outside another modal dialog.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { getConfig, type Direction } from '../../config/context.js';
	import { hotkeyKeys } from '../../keys/hotkeys.svelte.js';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';
	import * as Dialog from '../dialog/index.js';
	import CommandPaletteShortcut from './CommandPaletteShortcut.svelte';
	import { CommandPaletteState, setCommandPalette } from './command-palette.svelte.js';
	import type { CommandItem, CommandPage, CommandRunContext } from './types.js';

	interface Props {
		/** Bindable. */
		open?: boolean;
		/** Called when the user opens or closes the palette, and when a run closes it. */
		onOpenChange?: (open: boolean) => void;
		/** The first page, under every other. */
		root: CommandPage;
		/**
		 * Bindable. The pages above the root, the top one shown. Set with `open` to open the palette
		 * on a page.
		 */
		pages?: readonly CommandPage[];
		/** Called when the user opens a page or goes back. */
		onPagesChange?: (pages: readonly CommandPage[]) => void;
		/** Bindable. The text in the field. */
		query?: string;
		/** Called when the user changes the text, clears it, or opens a page or goes back. */
		onQueryChange?: (query: string) => void;
		/**
		 * The keys that open the palette from anywhere outside a modal dialog, and close it. `false`
		 * binds none.
		 */
		shortcut?: HotkeyDefinition | string | false;
		/** Called after every run, for a record of what was used. Opening a page is not a run. */
		onRun?: (item: CommandItem, context: CommandRunContext) => void;
		/** Defaults to the direction of `Config`. */
		dir?: Direction;
		children?: Snippet;
	}

	let {
		open = $bindable(false),
		onOpenChange,
		root,
		pages = $bindable([]),
		onPagesChange,
		query = $bindable(''),
		onQueryChange,
		shortcut = 'mod+k',
		onRun,
		dir,
		children
	}: Props = $props();

	const uid = $props.id();
	const config = getConfig();
	const keys = hotkeyKeys(() => (shortcut === false ? null : shortcut));

	const palette = new CommandPaletteState(
		{
			get open() {
				return open;
			},
			setOpen(value) {
				if (open === value) return;
				open = value;
				onOpenChange?.(value);
			},
			get root() {
				return root;
			},
			get pages() {
				return pages;
			},
			setPages(value, notify) {
				pages = value;
				if (notify) onPagesChange?.(value);
			},
			get query() {
				return query;
			},
			setQuery(value, notify) {
				query = value;
				if (notify) onQueryChange?.(value);
			},
			get shortcut() {
				return shortcut;
			},
			get keyShortcuts() {
				return keys.keyshortcuts;
			},
			onRun(item, context) {
				onRun?.(item, context);
			},
			get dir() {
				return dir ?? config.dir;
			}
		},
		`palta-command-palette-${uid}`
	);
	setCommandPalette(palette);

	// `root`, `pages` and `query` are the app's too: the saved queries follow the pages it sets, and
	// a top page it changes, the root at depth 0, starts with an empty query unless it sets one in
	// the same update.
	$effect.pre(() => {
		void root.id;
		void pages;
		void query;
		untrack(() => palette.follow());
	});

	// Opened again, also during the exit of a run: the run no longer decides where focus goes.
	$effect.pre(() => {
		if (open) untrack(() => palette.clearRun());
	});
</script>

<Dialog.Root bind:open={() => open, (value) => palette.setOpen(value)}>
	{#if shortcut !== false}
		<CommandPaletteShortcut {shortcut} onPress={() => palette.setOpen(true)} />
	{/if}
	{@render children?.()}
</Dialog.Root>
