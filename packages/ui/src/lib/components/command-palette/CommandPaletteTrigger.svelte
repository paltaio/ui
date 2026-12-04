<!--
@component
A button with the look of a search field that opens the palette: a search icon, the placeholder of
the root page, which names it, and the key caps of the palette's shortcut at the end. With a
`child` snippet it renders nothing itself: spread the snippet's `props` onto an element of your
own, such as an icon `Button`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { iconSearch } from '../../icons/index.js';
	import * as Dialog from '../dialog/index.js';
	import Icon from '../icon/Icon.svelte';
	import '../input/input.css';
	import Kbd from '../kbd/Kbd.svelte';
	import { getCommandPalette } from './command-palette.svelte.js';
	import type { CommandPaletteTriggerChildProps } from './types.js';
	import './command-palette.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'children' | 'type'> {
		/** Defaults to `md`. The heights of the `Input` sizes. */
		size?: 'sm' | 'md';
		/** Renders the trigger onto an element of your own. Other attributes then go unused. */
		child?: Snippet<[{ props: CommandPaletteTriggerChildProps }]>;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		size = 'md',
		child: own,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const palette = getCommandPalette('CommandPalette.Trigger');
	const placeholder = $derived(palette.root.placeholder ?? palette.root.label);
</script>

<Dialog.Trigger bind:ref>
	{#snippet child({ props })}
		{#if own}
			{@render own({ props: { ...props, 'aria-keyshortcuts': palette.keyShortcuts } })}
		{:else}
			<button
				{...rest}
				{...props}
				type="button"
				class={['palta-input', 'palta-command-palette-trigger', className]}
				data-slot="command-palette-trigger"
				data-size={size}
				aria-keyshortcuts={palette.keyShortcuts}
			>
				<Icon icon={iconSearch} />
				<span
					class="palta-command-palette-trigger-placeholder"
					data-slot="command-palette-trigger-placeholder">{placeholder}</span
				>
				{#if palette.shortcut !== false && palette.keyShortcuts}
					<span class="palta-input-end" aria-hidden="true">
						<Kbd hotkey={palette.shortcut} />
					</span>
				{/if}
			</button>
		{/if}
	{/snippet}
</Dialog.Trigger>
