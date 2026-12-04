<!--
@component
The palette: a modal `Dialog.Content` that holds the search field, the trail of pages above the
root, the list of results, a visually hidden status region and a footer of the keys in use. It
renders each time the palette opens, and sits near the top of the viewport, or fills it below
600px.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLDialogAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import * as Dialog from '../dialog/index.js';
	import CommandPalettePanel from './CommandPalettePanel.svelte';
	import { getCommandPalette } from './command-palette.svelte.js';
	import type { CommandRowSnippet } from './types.js';
	import '../../overlay/list.css';
	import './command-palette.css';

	interface Props extends Omit<
		HTMLDialogAttributes,
		| 'class'
		| 'id'
		| 'open'
		| 'role'
		| 'closedby'
		| 'aria-label'
		| 'aria-labelledby'
		| 'aria-describedby'
		| 'children'
		| 'dir'
	> {
		/** Names the dialog. Defaults to the `commandPalette` message. */
		label?: string;
		/**
		 * `fixed` keeps one height whatever the results, `fit` follows them up to 20rem of rows.
		 * Below 600px the palette fills the screen in both.
		 */
		height?: 'fixed' | 'fit';
		/**
		 * Milliseconds the palette animates, opening and closing. Defaults to the quick duration.
		 * Reduced motion still makes it 0.
		 */
		duration?: number;
		/** CSS easing function of the same animations. */
		easing?: string;
		/** Replaces the icon and the label of each item's row. */
		row?: CommandRowSnippet;
		/** Replaces the line shown when nothing matches. Gets the query. */
		empty?: Snippet<[string]>;
		/** Replaces the content of the footer. */
		footer?: Snippet;
		class?: ClassValue;
		ref?: HTMLDialogElement | null;
	}

	let {
		label,
		height = 'fixed',
		duration,
		easing,
		row,
		empty,
		footer,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const palette = getCommandPalette('CommandPalette.Content');
	const config = getConfig();
</script>

<Dialog.Content
	bind:ref
	{...rest}
	height="fixed"
	{duration}
	{easing}
	aria-label={label ?? config.messages.commandPalette}
	dir={palette.dir}
	class={['palta-command-palette', className]}
	onCloseAutoFocus={(event) => palette.closeAutoFocus(event)}
>
	<CommandPalettePanel dialog={ref} {height} {row} {empty} {footer} />
</Dialog.Content>
