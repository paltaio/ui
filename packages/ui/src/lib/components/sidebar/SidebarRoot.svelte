<!--
@component
Holds the state of one sidebar and lays out `Sidebar.Panel` and `Sidebar.Inset` side by side.
Renders a `<div>` as tall as the viewport. Below the breakpoint the panel is a sheet that opens over
the page.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { isComposing } from '../../keys/composition.js';
	import {
		Breakpoint,
		belowQuery,
		type BreakpointWidth
	} from '../../viewport/breakpoint.svelte.js';
	import {
		fromEditingHost,
		fromTextField,
		holdsPlatformModifier,
		keyShortcuts,
		matchesShortcut,
		parseShortcut,
		setSidebarRoot,
		SidebarRootState
	} from './sidebar.svelte.js';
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
		 * shortcut, or a trigger inside the panel closes it.
		 */
		onSheetOpenChange?: (open: boolean) => void;
		/**
		 * Keys that toggle the panel, such as `mod+b` or `alt+shift+s`. `mod` is Control or Meta.
		 * `false` turns it off.
		 */
		shortcut?: string | false;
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
			get keyShortcuts() {
				return keys ? keyShortcuts(keys) : undefined;
			},
			get sheet() {
				return sheet;
			}
		},
		`palta-sidebar-${uid}`
	);
	setSidebarRoot(root);

	const parsed = $derived(shortcut === false ? null : parseShortcut(shortcut));
	const keys = $derived(parsed && !('unknown' in parsed) ? parsed : null);

	if (DEV) {
		$effect(() => {
			if (parsed && 'unknown' in parsed) {
				console.warn(
					`Sidebar.Root: the shortcut "${shortcut}" has parts it does not know (${parsed.unknown.join(', ')}); use modifiers mod, ctrl, meta, alt, shift and one key, such as "mod+b"`
				);
			}
		});
	}

	$effect(() => {
		const shortcut = keys;
		if (!shortcut) return;
		return on(window, 'keydown', (event) => {
			if (event.defaultPrevented || event.repeat || isComposing(event)) return;
			if (!matchesShortcut(event, shortcut)) return;
			// Rich-text editors keep the keys, such as Mod+B for bold.
			if (fromEditingHost(event)) return;
			// In a text field the other key edits text, such as Control+B moving the caret on macOS.
			if (shortcut.mod && fromTextField(event) && !holdsPlatformModifier(event)) return;
			event.preventDefault();
			root.toggle();
		});
	});

	// The server and hydration render the panel in place, where `layout` hides it below the
	// breakpoint; `narrow.below` turns true and the panel moves into the sheet once mounted.
	// A length that is not a token name goes into the query as written, so any CSS length works.
	const width = $derived((breakpoint ?? 'sidebar') as BreakpointWidth);
	const narrow = new Breakpoint(() => width);
	const below = $derived(belowQuery(width));
	const sheet = $derived(narrow.below);

	// The sheet layout, in CSS so it holds from the first paint: the panel in place hides, the
	// page fills the root, and the root becomes the `palta-sidebar-narrow` query container.
	const scope = `[data-sidebar-id="${uid}"]`;
	const layout = $derived(`@layer palta.reset, palta.tokens, palta.base, palta.components;
@layer palta.components {
	@media ${below} {
		${scope} { container: palta-sidebar-narrow / inline-size; }
		${scope} > .palta-sidebar-panel { display: none; }
		${scope} > .palta-sidebar-inset { margin: 0; border-radius: 0; box-shadow: none; }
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
	{@render children?.()}
</div>
