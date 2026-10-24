<!--
A breadcrumb in a box of `width`, after a Start field. With `heading`, a heading names the trail
through `aria-labelledby`. With `well`, a second trail of the same items in the `well` variant
follows the first.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import Breadcrumb from './Breadcrumb.svelte';
	import type { BreadcrumbItem, BreadcrumbVariant } from './types.js';

	let {
		theme,
		dir = 'ltr',
		width = '600px',
		items,
		label,
		current,
		maxItems,
		tooltips,
		variant,
		heading,
		well = false
	}: {
		theme?: string;
		dir?: Direction;
		width?: string;
		items: readonly BreadcrumbItem[];
		label?: string;
		current?: 'page' | 'location';
		maxItems?: number;
		tooltips?: boolean;
		variant?: BreadcrumbVariant;
		heading?: string;
		well?: boolean;
	} = $props();

	let ref: HTMLElement | null = $state(null);
</script>

<input aria-label="Start" />

<Config {dir}>
	<div data-theme={theme} {dir} style="background-color: var(--palta-color-surface-base)">
		{#if heading}<h2 id="trail-heading">{heading}</h2>{/if}
		<div data-testid="box" style:inline-size={width}>
			<Breadcrumb
				bind:ref
				{items}
				{label}
				{current}
				{maxItems}
				{tooltips}
				{variant}
				aria-labelledby={heading ? 'trail-heading' : undefined}
				class="extra"
				data-testid="root"
			/>
			{#if well}
				<Breadcrumb {items} {current} {maxItems} {tooltips} variant="well" label="Well trail" />
			{/if}
		</div>
	</div>
</Config>

<input aria-label="End" />

<p data-testid="ref">{ref?.tagName ?? ''}</p>
