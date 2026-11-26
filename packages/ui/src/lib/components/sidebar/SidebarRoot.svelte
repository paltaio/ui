<!--
@component
Holds the state of one sidebar and lays out `Sidebar.Panel` and `Sidebar.Inset` side by side.
Renders a `<div>` as tall as the viewport. Below the breakpoint the panel is a sheet that opens over
the page.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { hotkeyKeys } from '../../keys/hotkeys.svelte.js';
	import type { HotkeyDefinition } from '../../keys/shortcut.js';
	import {
		Breakpoint,
		belowQuery,
		type BreakpointWidth
	} from '../../viewport/breakpoint.svelte.js';
	import SidebarShortcut from './SidebarShortcut.svelte';
	import { setSidebarRoot, SidebarRootState } from './sidebar.svelte.js';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		/** Bindable. Expanded beside the page, or collapsed to icons. */
		open?: boolean;
		/** Called when the trigger or the shortcut expands or collapses the panel. */
		onOpenChange?: (open: boolean) => void;
		/** Bindable. Whether the sheet is open, below the breakpoint. */
		sheetOpen?: boolean;
		/**
		 * Called when the trigger or the shortcut opens the sheet, or Escape, the backdrop, a link, the
		 * shortcut, a trigger inside the panel, or a viewport at least as wide as the breakpoint closes
		 * it.
		 */
		onSheetOpenChange?: (open: boolean) => void;
		/**
		 * Keys that toggle the panel, such as `mod+b` or `alt+shift+s`, or a hotkey definition.
		 * `mod` is Control or Command. `false` turns it off.
		 */
		shortcut?: HotkeyDefinition | string | false;
		/**
		 * A breakpoint token's name or a CSS length: below this viewport width the panel is a sheet.
		 * Defaults to `'sidebar'`, the `breakpoint.sidebar` token.
		 */
		breakpoint?: string;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		open = $bindable(true),
		onOpenChange,
		sheetOpen = $bindable(false),
		onSheetOpenChange,
		shortcut = 'mod+b',
		breakpoint,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const root = new SidebarRootState(
		{
			get open() {
				return open;
			},
			setOpen(value) {
				if (open === value) return;
				open = value;
				onOpenChange?.(value);
			},
			get sheetOpen() {
				return sheetOpen;
			},
			setSheetOpen(value) {
				if (sheetOpen === value) return;
				sheetOpen = value;
				onSheetOpenChange?.(value);
			},
			get shortcut() {
				return shortcut;
			},
			get keyShortcuts() {
				return keys.keyshortcuts;
			},
			get sheet() {
				return sheet;
			}
		},
		`palta-sidebar-${uid}`
	);
	setSidebarRoot(root);

	const keys = hotkeyKeys(() => (shortcut === false ? null : shortcut));

	// The server and hydration render the panel in place, where `layout` hides it below the
	// breakpoint; `narrow.below` turns true and the panel moves into the sheet once mounted.
	// A length that is not a token name goes into the query as written, so any CSS length works.
	const width = $derived((breakpoint ?? 'sidebar') as BreakpointWidth);
	const narrow = new Breakpoint(() => width);
	const below = $derived(belowQuery(width));
	const sheet = $derived(narrow.below);

	// The sheet layout, in CSS so it holds from the first paint: the panel in place hides, the
	// page fills the root, the root becomes the `palta-sidebar-narrow` query container, and the
	// skip link shows at the top of the page.
	const scope = `[data-sidebar-id="${uid}"]`;
	const layout = $derived(`@layer palta.reset, palta.tokens, palta.base, palta.components;
@layer palta.components {
	@media ${below} {
		${scope} { container: palta-sidebar-narrow / inline-size; }
		${scope} > .palta-sidebar-panel { display: none; }
		${scope} > .palta-sidebar-inset { margin: 0; border-radius: 0; box-shadow: none; }
		${scope} > .palta-button.palta-sidebar-skip-link:focus { inset-block-start: var(--palta-space-2); }
	}
}`);

	// Leaving the sheet layout closes the sheet. The parent owns `sheetOpen` and hears about the
	// close through `onSheetOpenChange`, which a value derived here would not reach.
	$effect(() => {
		if (!narrow.below) untrack(() => root.setSheetOpen(false));
	});
</script>

<svelte:head>
	<!-- Svelte inserts a nested <style> as is, with `{layout}` as literal text. -->
	<svelte:element this={"style"}>{layout}</svelte:element>
</svelte:head>

<div
	bind:this={ref}
	{...rest}
	class={['palta-sidebar-root', className]}
	data-slot="sidebar-root"
	data-sidebar-id={uid}
	data-state={root.collapsed ? 'collapsed' : 'expanded'}
	data-sheet={root.sheet ? '' : undefined}
>
	{#if shortcut !== false}
		<!-- A page scope: the shortcut works with focus anywhere outside a modal dialog. -->
		<SidebarShortcut element={ref} {shortcut} activation="page" onPress={() => root.toggle()} />
	{/if}
	{@render children?.()}
</div>
