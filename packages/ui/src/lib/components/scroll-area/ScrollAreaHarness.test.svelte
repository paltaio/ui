<script lang="ts">
	import ScrollArea from './ScrollArea.svelte';
	import type { ScrollAreaOrientation, ScrollAreaType } from './types.js';

	let {
		orientation = 'vertical',
		type = 'hover',
		scrollHideDelay = 0,
		label,
		fade = false,
		focusable = true,
		snap = false,
		rows = 40,
		wide = false,
		dir = 'ltr',
		inGrid = false,
		theme,
		overflowX,
		overflowY,
		onViewport
	}: {
		orientation?: ScrollAreaOrientation;
		type?: ScrollAreaType;
		scrollHideDelay?: number;
		label?: string;
		fade?: boolean;
		focusable?: boolean;
		/** Renders a row of twelve cards that the viewport snaps to. */
		snap?: boolean;
		rows?: number;
		wide?: boolean;
		dir?: 'ltr' | 'rtl';
		/** Puts the area in a grid, whose auto column would grow to fit wide content. */
		inGrid?: boolean;
		theme?: string;
		/** Renders one block this many pixels wider than the area, in place of the rows. */
		overflowX?: number;
		/** Renders one block this many pixels taller than the area, in place of the rows. */
		overflowY?: number;
		onViewport?: (viewport: HTMLDivElement | null) => void;
	} = $props();

	let viewportRef: HTMLDivElement | null = $state(null);
	$effect(() => onViewport?.(viewportRef));
</script>

<input aria-label="Start" />

<div
	{dir}
	data-theme={theme}
	data-testid="frame"
	style:display={inGrid ? 'grid' : undefined}
	style:inline-size="calc(var(--palta-space-12) * 5)"
>
	<ScrollArea
		{orientation}
		{type}
		{scrollHideDelay}
		{label}
		{fade}
		{focusable}
		viewportClass={snap ? 'snap' : undefined}
		bind:viewportRef
		data-testid="area"
		style="block-size: calc(var(--palta-space-12) * 4)"
	>
		{#if wide}
			<div data-testid="wide" style:inline-size="calc(var(--palta-space-12) * 15)">
				Retention runs nightly at 02:00 and keeps the last 30 days of snapshots.
			</div>
		{/if}
		{#if overflowX !== undefined || overflowY !== undefined}
			<div
				data-testid="block"
				style:inline-size={overflowX === undefined
					? undefined
					: `calc(var(--palta-space-12) * 5 + ${overflowX}px)`}
				style:block-size={overflowY === undefined
					? undefined
					: `calc(var(--palta-space-12) * 4 + ${overflowY}px)`}
			>
				Snapshot 1
			</div>
		{:else if snap}
			<div class="cards">
				{#each { length: 12 }, index (index)}
					<div class="card">Snapshot {index + 1}</div>
				{/each}
			</div>
		{:else}
			{#each { length: rows }, index (index)}
				<p data-testid={`row-${index + 1}`}>Snapshot {index + 1}</p>
			{/each}
		{/if}
	</ScrollArea>
</div>

<p>Outside</p>

<input aria-label="End" />

<style>
	:global(.snap) {
		scroll-snap-type: x mandatory;
	}

	.cards {
		display: flex;
	}

	.card {
		flex: none;
		inline-size: calc(var(--palta-space-12) * 2);
		scroll-snap-align: start;
	}
</style>
