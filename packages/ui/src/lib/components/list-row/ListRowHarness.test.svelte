<!--
Rows between a Start field and an End field, in a 240px box. `contents` renders each anatomy
alone inside a link, or inside a button with `host="button"`. `rows` renders `ListRow`s, inside a
`ListRowList` with `aria-label="Sessions"` with `list`; an array among `rows` renders its rows in
one block, so they leave the DOM together. `thumbnailWidth` and `thumbnailHeight` set the size
properties of the thumbnails on that box.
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
		/**
		 * What `thumbnail` holds, in place of the icon and the status, in `rows` only: nothing, a wide
		 * picture, an empty video or canvas, or a 40px `Avatar` named Ana Torres, which can be 32px or
		 * have a count on its corner.
		 */
		thumbnail?: 'empty' | 'img' | 'video' | 'canvas' | 'avatar' | 'small avatar' | 'counted avatar';
	}

	const wide = `data:image/svg+xml,${encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="teal"/></svg>'
	)}`;
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import { iconFiles, iconMore } from '../../icons/index.js';
	import Avatar from '../avatar/Avatar.svelte';
	import Button from '../button/Button.svelte';
	import CountAnchor from '../count-badge/CountAnchor.svelte';
	import CountBadge from '../count-badge/CountBadge.svelte';
	import Switch from '../switch/Switch.svelte';
	import ListRow from './ListRow.svelte';
	import ListRowContent from './ListRowContent.svelte';
	import ListRowList from './ListRowList.svelte';
	import type { ListRowLeading } from './types.js';

	let {
		theme,
		dir = 'ltr',
		host = 'link',
		contents = [],
		rows = [],
		list = false,
		thumbnailWidth,
		thumbnailHeight,
		onSelect
	}: {
		theme?: string;
		dir?: Direction;
		host?: 'link' | 'button';
		contents?: Row[];
		rows?: (Row | Row[])[];
		list?: boolean;
		thumbnailWidth?: string;
		thumbnailHeight?: string;
		onSelect?: (id: string) => void;
	} = $props();

	let rowList: { focusNext(): void } | undefined = $state();

	export const focusNext = () => rowList?.focusNext();

	const leading = (row: Row, thumbnail?: Snippet): ListRowLeading => {
		if (row.thumbnail) return { thumbnail };
		const icon = row.icon ? iconFiles : undefined;
		return row.status ? { icon, status: row.status.tone, statusLabel: row.status.label } : { icon };
	};

	const anatomy = (row: Row, thumbnail?: Snippet) => ({
		title: row.title,
		description: row.description,
		meta: row.meta,
		unread: row.unread,
		wrap: row.wrap,
		size: row.size,
		...leading(row, thumbnail)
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
	{#snippet thumbnail()}
		{#if row.thumbnail === 'img'}
			<img src={wide} alt="" />
		{:else if row.thumbnail === 'video'}
			<video></video>
		{:else if row.thumbnail === 'canvas'}
			<canvas></canvas>
		{:else if row.thumbnail === 'avatar'}
			<Avatar name="Ana Torres" size="lg" />
		{:else if row.thumbnail === 'small avatar'}
			<Avatar name="Ana Torres" size="md" />
		{:else if row.thumbnail === 'counted avatar'}
			<CountAnchor>
				<Avatar name="Ana Torres" size="lg" />
				{#snippet mark()}<CountBadge count={3} />{/snippet}
			</CountAnchor>
		{/if}
	{/snippet}
	<ListRow
		{...anatomy(row, thumbnail)}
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
		style:--palta-list-row-thumbnail-width={thumbnailWidth}
		style:--palta-list-row-thumbnail-height={thumbnailHeight}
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
