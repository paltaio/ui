<!--
@component
One row of the palette's list: an item, with its icon and label (or the `row` snippet), its detail,
the key caps of its shortcut and its check, or the "Show N more" row of a group.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import { iconCheck } from '../../icons/index.js';
	import { hotkeyKeys } from '../../keys/hotkeys.svelte.js';
	import Icon from '../icon/Icon.svelte';
	import Kbd from '../kbd/Kbd.svelte';
	import type { CommandRowSnippet } from './types.js';
	import { moreText, type PaletteRow } from './view.js';

	let {
		row,
		active,
		content
	}: {
		row: PaletteRow;
		/** Whether the row is the highlighted one. */
		active: boolean;
		content?: CommandRowSnippet;
	} = $props();

	const config = getConfig();
	const item = $derived(row.item);
	const keys = hotkeyKeys(() => row.item?.shortcut ?? null, config);
</script>

<div
	id={row.id}
	role="option"
	class="palta-list-item palta-list-option"
	data-slot="command-palette-item"
	aria-selected={active ? 'true' : undefined}
	aria-checked={item?.checked === undefined ? undefined : item.checked ? 'true' : 'false'}
	aria-disabled={item?.disabled ? 'true' : undefined}
	aria-keyshortcuts={keys.keyshortcuts}
	data-highlighted={active ? '' : undefined}
	data-disabled={item?.disabled ? '' : undefined}
>
	<span class="palta-list-item-label palta-list-option-text">
		{#if !item}
			{moreText(config, row.more)}
		{:else if content}
			{@render content(item, { highlighted: active, ranges: row.ranges })}
		{:else}
			{#if item.icon}<Icon icon={item.icon} />{/if}{item.label}
		{/if}
	</span>
	{#if item?.detail}
		<span class="palta-list-option-detail">{item.detail}</span>
	{/if}
	{#if item?.shortcut}
		<span
			class="palta-command-palette-shortcut"
			data-slot="command-palette-shortcut"
			aria-hidden="true"
		>
			<Kbd hotkey={item.shortcut} />
		</span>
	{/if}
	{#if item?.checked !== undefined}
		<span class="palta-list-indicator">
			{#if item.checked}<Icon icon={iconCheck} />{/if}
		</span>
	{/if}
</div>
