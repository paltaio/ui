<!--
A 320px area of `rows` rows between two fields. `reveal` and `following` go to ScrollArea as its
prop and its root's `data-following`. With `sentinel`, the rows sit in a flex column whose first
child is a 2px end sentinel shown last, as in a transcript that follows its end. The first row
holds a "Copy" button at its inline end.
-->
<script lang="ts">
	import ScrollArea from './ScrollArea.svelte';
	import type { ScrollAreaType } from './types.js';

	let {
		reveal,
		following = false,
		type = 'scroll',
		dir = 'ltr',
		rows = 40,
		sentinel = false,
		scrollHideDelay = 100,
		onCopy
	}: {
		reveal?: boolean;
		following?: boolean;
		type?: ScrollAreaType;
		dir?: 'ltr' | 'rtl';
		rows?: number;
		sentinel?: boolean;
		scrollHideDelay?: number;
		onCopy?: () => void;
	} = $props();

	let lastText = $state('Snapshot kept for thirty days');

	/** Adds `text` to the last row. */
	export function grow(text = ' and one more line of the row that wraps') {
		lastText += text;
	}
</script>

<input aria-label="Start" />

<div {dir} style:inline-size="calc(var(--palta-space-12) * 6)">
	<ScrollArea
		{type}
		{scrollHideDelay}
		label="Rows"
		data-testid="area"
		style="block-size: 320px"
		{reveal}
		data-following={following ? '' : undefined}
	>
		<div
			data-testid="column"
			style:display={sentinel ? 'flex' : undefined}
			style:flex-direction={sentinel ? 'column' : undefined}
		>
			{#if sentinel}
				<div
					data-testid="sentinel"
					style="order: 1; flex: none; block-size: 2px; margin-block-start: -2px; overflow-anchor: auto"
				></div>
			{/if}
			<p data-testid="row-1" style:display="flex" style:justify-content="space-between">
				<span>Snapshot 1 kept for thirty days</span>
				<button type="button" onclick={() => onCopy?.()}>Copy</button>
			</p>
			{#each { length: rows - 2 }, index (index)}
				<p data-testid={`row-${index + 2}`}>Snapshot {index + 2} kept for thirty days</p>
			{/each}
			<p data-testid={`row-${rows}`}>{lastText}</p>
		</div>
	</ScrollArea>
</div>

<input aria-label="End" />
