<!--
Rows between a Start field and an End field, in a 240px box. `contents` renders each anatomy
alone inside a link, or inside a button with `host="button"`. `rows` renders `ListRow`s, inside a
`ListRowList` with `aria-label="Sessions"` with `list`; an array among `rows` renders its rows in
one block, so they leave the DOM together.
-->
<script module lang="ts">
	import type { BadgeTone } from '../badge/types.js';

	export interface Row {
		id: string;
		title: string;
		description?: string;
		/** The row's `status` and `statusLabel`. */
		status?: { tone: BadgeTone; label: string };
		meta?: string;
		unread?: boolean | number;
		wrap?: boolean;
		size?: 'sm' | 'md';
		/** Puts a file icon in the start column. */
		icon?: boolean;
		/** A link to `#{id}`. */
		link?: boolean;
		/** A button that reports its id to the harness's `onSelect`. */
		button?: boolean;
		selected?: boolean;
		current?: 'page' | 'location';
		disabled?: boolean;
		/** A small ghost button named "Actions for {title}" in `actions`. */
		actions?: boolean;
		/** A Switch named after the title in `end`. */
		toggle?: boolean;
	}
</script>

<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import { iconFiles, iconMore } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Switch from '../switch/Switch.svelte';
	import ListRow from './ListRow.svelte';
	import ListRowContent from './ListRowContent.svelte';
	import ListRowList from './ListRowList.svelte';
	import type { ListRowStatus } from './types.js';

	let {
		theme,
		dir = 'ltr',
		host = 'link',
		contents = [],
		rows = [],
		list = false,
		onSelect
	}: {
		theme?: string;
		dir?: Direction;
		host?: 'link' | 'button';
		contents?: Row[];
		rows?: (Row | Row[])[];
		list?: boolean;
		onSelect?: (id: string) => void;
	} = $props();

	let rowList: { focusNext(): void } | undefined = $state();

	export const focusNext = () => rowList?.focusNext();

	const status = (row: Row): ListRowStatus =>
		row.status ? { status: row.status.tone, statusLabel: row.status.label } : {};

	const anatomy = (row: Row) => ({
		title: row.title,
		description: row.description,
		meta: row.meta,
		unread: row.unread,
		wrap: row.wrap,
		size: row.size,
		icon: row.icon ? iconFiles : undefined,
		...status(row)
	});

	const kind = (row: Row) =>
		row.link ? { href: `#${row.id}` } : row.button ? { onSelect: () => onSelect?.(row.id) } : {};

	const key = (entry: Row | Row[]) =>
		Array.isArray(entry) ? entry.map((row) => row.id).join(' ') : entry.id;
</script>

{#snippet listRow(row: Row)}
	{#snippet actions()}
		<Button size="sm" variant="ghost" icon={iconMore} aria-label={`Actions for ${row.title}`} />
	{/snippet}
	{#snippet toggle()}
		<Switch aria-label={row.title} />
	{/snippet}
	<ListRow
		{...anatomy(row)}
		{...kind(row)}
		selected={row.selected}
		current={row.current}
		disabled={row.disabled}
		actions={row.actions ? actions : undefined}
		end={row.toggle ? toggle : undefined}
		data-testid={row.id}
	/>
{/snippet}

{#snippet entries()}
	{#each rows as entry (key(entry))}
		{#if Array.isArray(entry)}
			{#each entry as row (row.id)}
				{@render listRow(row)}
			{/each}
		{:else}
			{@render listRow(entry)}
		{/if}
	{/each}
{/snippet}

<input aria-label="Start" />

<Config {dir}>
	<div
		data-theme={theme}
		data-rm=""
		{dir}
		style:inline-size="240px"
		style:padding="var(--palta-space-1)"
		style:background-color="var(--palta-color-surface-base)"
	>
		{#each contents as row (row.id)}
			{#if host === 'button'}
				<button type="button" class="palta-plain-button" data-testid={row.id}>
					<ListRowContent {...anatomy(row)} />
				</button>
			{:else}
				<a href={`#${row.id}`} data-testid={row.id} style="display: block; color: inherit">
					<ListRowContent {...anatomy(row)} />
				</a>
			{/if}
		{/each}
		{#if list}
			<ListRowList aria-label="Sessions" bind:this={rowList}>
				{@render entries()}
			</ListRowList>
		{:else}
			{@render entries()}
		{/if}
	</div>
</Config>

<input aria-label="End" />
